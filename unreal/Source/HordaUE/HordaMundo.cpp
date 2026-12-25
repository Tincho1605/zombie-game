#include "HordaMundo.h"

#include "Animation/AnimSequence.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/PostProcessComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "HordaCamara.h"
#include "HordaMando.h"
#include "HordaUE.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Movimientos.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundWave.h"

namespace
{
	/** De la simulación (metros, X este, Z sur) a Unreal (centímetros, X este, Y sur). */
	FVector AUnreal(horda::V2 P, float AltoMetros = 0.f) { return FVector(P.x * 100.f, P.z * 100.f, AltoMetros * 100.f); }
	horda::V2 AMetros(FVector P) { return horda::V2{ static_cast<float>(P.X / 100.0), static_cast<float>(P.Y / 100.0) }; }
	FRotator AGiro(float Radianes) { return FRotator(0.f, -FMath::RadiansToDegrees(Radianes), 0.f); }

	const TCHAR* TROPA[] = { TEXT("s_rifle"), TEXT("s_mg"), TEXT("s_sniper"), TEXT("tanque") };

	/** Medida y altura del humo de la explosión a lo largo de su vida (metros, para un radio de 5). */
	const float HUMO[9][3] = { { 0.00f, 3.4f, 0.28f }, { 0.04f, 4.6f, 0.33f }, { 0.09f, 7.1f, 1.55f }, { 0.16f, 9.8f, 2.45f }, { 0.25f, 12.7f, 3.0f }, { 0.35f, 14.8f, 3.55f }, { 0.50f, 15.9f, 3.71f }, { 0.75f, 16.6f, 3.92f }, { 1.00f, 17.5f, 4.01f } };

	horda::ETropa TipoDe(const horda::Mundo& M, int32 Escuadra)
	{
		for (const horda::Escuadra& E : M.escuadras) if (E.id == Escuadra) return E.tipo;
		return horda::ETropa::Fusileros;
	}
}

AHordaMundo::AHordaMundo()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Raiz"));

	Sol = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sol"));
	Sol->SetupAttachment(RootComponent);
	Cielo = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("Cielo"));
	Cielo->SetupAttachment(RootComponent);
	LuzCielo = CreateDefaultSubobject<USkyLightComponent>(TEXT("LuzCielo"));
	LuzCielo->SetupAttachment(RootComponent);
	Niebla = CreateDefaultSubobject<UExponentialHeightFogComponent>(TEXT("Niebla"));
	Niebla->SetupAttachment(RootComponent);
	Imagen = CreateDefaultSubobject<UPostProcessComponent>(TEXT("Imagen"));
	Imagen->SetupAttachment(RootComponent);

	Sol->SetMobility(EComponentMobility::Movable);
	Sol->SetRelativeRotation(FRotator(-38.f, 32.f, 0.f));
	Sol->Intensity = 9.f;
	Sol->LightColor = FColor(255, 238, 214);
	LuzCielo->SetMobility(EComponentMobility::Movable);
	LuzCielo->bRealTimeCapture = true;
	LuzCielo->Intensity = 1.1f;
	Niebla->FogDensity = 0.012f;
	Niebla->FogHeightFalloff = 0.12f;

	// exposición fija: la imagen no se aclara ni se oscurece sola
	FPostProcessSettings& P = Imagen->Settings;
	Imagen->bUnbound = true;
	P.bOverride_AutoExposureMinBrightness = true;
	P.AutoExposureMinBrightness = 0.35f;
	P.bOverride_AutoExposureMaxBrightness = true;
	P.AutoExposureMaxBrightness = 0.35f;
	P.bOverride_AutoExposureBias = true;
	P.AutoExposureBias = 0.f;
	P.bOverride_BloomIntensity = true;
	P.BloomIntensity = 0.55f;
	P.bOverride_VignetteIntensity = true;
	P.VignetteIntensity = 0.35f;
	P.bOverride_MotionBlurAmount = true;
	P.MotionBlurAmount = 0.f;
}

// ------------------------------------------------------------------ recursos

template <class T>
T* AHordaMundo::Carga(const TCHAR* Carpeta, const FString& Nombre)
{
	const FString Ruta = FString::Printf(TEXT("/Game/Horda/%s/%s.%s"), Carpeta, *Nombre, *Nombre);
	if (const TObjectPtr<UObject>* Ya = Cargado.Find(Ruta)) return Cast<T>(Ya->Get());
	T* Cosa = LoadObject<T>(nullptr, *Ruta, nullptr, LOAD_NoWarn | LOAD_Quiet);
	if (!Cosa) UE_LOG(LogHorda, Warning, TEXT("Falta %s"), *Ruta);
	Cargado.Add(Ruta, Cosa);
	return Cosa;
}

UMaterialInterface* AHordaMundo::Material(const FString& Nombre)
{
	return Carga<UMaterialInterface>(TEXT("Materiales"), Nombre);
}

/** Pone a cada parte de un modelo el material que se llama como ella. */
void AHordaMundo::Viste(UMeshComponent* Malla)
{
	for (const FName& Parte : Malla->GetMaterialSlotNames())
	{
		const int32 I = Malla->GetMaterialIndex(Parte);
		if (UMaterialInterface* M = Material(Parte.ToString()); M && I != INDEX_NONE) Malla->SetMaterial(I, M);
	}
}

UStaticMeshComponent* AHordaMundo::Pieza(UStaticMesh* Forma, UMaterialInterface* Mat, bool bSombra)
{
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this);
	C->SetMobility(EComponentMobility::Movable);
	C->SetupAttachment(RootComponent);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C->SetCastShadow(bSombra);
	C->SetStaticMesh(Forma);
	if (Mat) C->SetMaterial(0, Mat);
	AddInstanceComponent(C);
	C->RegisterComponent();
	return C;
}

// ------------------------------------------------------------------ montaje

void AHordaMundo::BeginPlay()
{
	Super::BeginPlay();
	Dado.Initialize(static_cast<int32>(FPlatformTime::Cycles()));
	bArte = Carga<USkeletalMesh>(TEXT("Personajes"), TEXT("SK_z_man")) != nullptr;

	Lejania = NewObject<USoundAttenuation>(this);
	Lejania->Attenuation.bAttenuate = true;
	Lejania->Attenuation.bSpatialize = true;
	Lejania->Attenuation.AttenuationShapeExtents = FVector(3500.f, 0.f, 0.f);
	Lejania->Attenuation.FalloffDistance = 14000.f;

	Empieza();
	PonEscenario();
	PonLuces();
	SuenaAqui(TEXT("viento"), 1, 0.35f);
}

void AHordaMundo::Empieza()
{
	for (TPair<int32, FCuerpo>& C : Cuerpos) Guarda(C.Value);
	Cuerpos.Reset();
	Juego = MakeUnique<horda::Mundo>(static_cast<uint32_t>(Semilla));
	Semilla = Dado.RandRange(1, 1000000);
	bPausa = false;
	Ritmo = 1.f;
	Avisa(TEXT("Aquí mando. La ciudad ha caído y vienen hacia el puesto. Aguanten diez oleadas."));
}

void AHordaMundo::PonLuces()
{
	for (int32 I = 0; I < 8; I++)
	{
		UPointLightComponent* L = NewObject<UPointLightComponent>(this);
		L->SetMobility(EComponentMobility::Movable);
		L->SetupAttachment(RootComponent);
		L->SetCastShadows(false);
		L->SetIntensity(0.f);
		L->SetLightColor(FLinearColor(1.f, 0.56f, 0.22f));
		AddInstanceComponent(L);
		L->RegisterComponent();
		Luces.Add(L);
		LuzVida.Add(0.f);
	}
}

void AHordaMundo::PonEscenario()
{
	UStaticMesh* Plano = Carga<UStaticMesh>(TEXT("Escenario"), TEXT("SM_plano"));
	UStaticMesh* PlanoMotor = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Plane.Plane"));
	UStaticMesh* Cubo = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));

	auto Suelo = [&](const TCHAR* Mat, FVector Donde, FVector Escala)
	{
		UStaticMeshComponent* S = Pieza(Plano ? Plano : PlanoMotor, Material(Mat), false);
		S->SetRelativeLocation(Donde);
		S->SetRelativeScale3D(Escala);
	};
	Suelo(TEXT("M_Suelo"), FVector::ZeroVector, FVector(1000.f, 1000.f, 1.f));
	// las dos avenidas que se cruzan en la base: cada tramo va de una puerta del cerco al borde de la ciudad
	const float Ancho = 15.f;
	Suelo(TEXT("M_Calle"), FVector(0.f, -7200.f, 1.5f), FVector(Ancho, 96.f, 1.f));
	Suelo(TEXT("M_Calle"), FVector(0.f, 7600.f, 1.5f), FVector(Ancho, 88.f, 1.f));
	Suelo(TEXT("M_CalleX"), FVector(-7400.f, 0.f, 1.5f), FVector(92.f, Ancho, 1.f));
	Suelo(TEXT("M_CalleX"), FVector(7400.f, 0.f, 1.5f), FVector(92.f, Ancho, 1.f));

	// las piezas iguales comparten una sola malla repetida
	TMap<FString, UInstancedStaticMeshComponent*> Grupos;
	for (const horda::Pieza& P : Juego->piezas)
	{
		const FString Nombre = UTF8_TO_TCHAR(P.modelo.c_str());
		UStaticMesh* Forma = Carga<UStaticMesh>(TEXT("Escenario"), TEXT("SM_") + Nombre);
		UInstancedStaticMeshComponent*& G = Grupos.FindOrAdd(Forma ? Nombre : FString(TEXT("cubo")));
		if (!G)
		{
			G = NewObject<UInstancedStaticMeshComponent>(this);
			G->SetMobility(EComponentMobility::Movable);
			G->SetupAttachment(RootComponent);
			G->SetCollisionEnabled(ECollisionEnabled::NoCollision);
			G->SetStaticMesh(Forma ? Forma : Cubo);
			AddInstanceComponent(G);
			G->RegisterComponent();
			if (Forma) Viste(G);
		}
		const FRotator Vuelta(0.f, -90.f * P.giro, 0.f);
		if (Forma) G->AddInstance(FTransform(Vuelta, AUnreal(P.p, P.y)), true);
		// sin arte importado se ve al menos un bloque del tamaño de la pieza
		else G->AddInstance(FTransform(FRotator::ZeroRotator, AUnreal(P.p, P.y + P.alto / 2.f), FVector(P.ancho, P.fondo, P.alto)), true);
	}
}

// ------------------------------------------------------------------ órdenes

void AHordaMundo::Compra(int32 Tropa)
{
	const horda::ETropa T = static_cast<horda::ETropa>(Tropa);
	if (Acabada()) return;
	if (Juego->Compra(T)) { SuenaAqui(TEXT("compra"), 1, 0.7f); Avisa(FString::Printf(TEXT("%s: listos en el patio."), UTF8_TO_TCHAR(horda::Mundo::Ficha(T).nombre))); }
	else Avisa(static_cast<int32>(Juego->escuadras.size()) >= horda::Mundo::TOPE_ESCUADRAS ? TEXT("No caben más escuadras.") : TEXT("No hay fondos suficientes."));
}

void AHordaMundo::Ordena(const TSet<int32>& Escuadras, FVector Donde)
{
	std::vector<int> Ids;
	for (const int32 E : Escuadras) Ids.push_back(E);
	if (Ids.empty() || Acabada()) return;
	Juego->Ordena(Ids, AMetros(Donde));
	Efecto(FEfecto::EClase::Marca, FVector(Donde.X, Donde.Y, 9.f), 3.2f, 0.7f);
	SuenaAqui(TEXT("orden"), 4, 0.55f);
}

bool AHordaMundo::PideApoyo(bool bMisil, FVector Donde)
{
	if (Acabada()) return false;
	const bool bVa = bMisil ? Juego->Misil(AMetros(Donde)) : Juego->Mortero(AMetros(Donde));
	if (!bVa) { Avisa(TEXT("Ese apoyo todavía no está listo.")); return false; }
	Efecto(FEfecto::EClase::Marca, FVector(Donde.X, Donde.Y, 9.f), bMisil ? 14.f : 8.f, 1.6f);
	Suena(TEXT("silbido"), 1, Donde, 0.9f);
	Avisa(bMisil ? TEXT("Misil en camino. ¡A cubierto!") : TEXT("Mortero, seis granadas en el aire."));
	return true;
}

void AHordaMundo::Adelanta() { Juego->Adelanta(); }

bool AHordaMundo::Acabada() const { return Juego->fase == horda::EFase::Victoria || Juego->fase == horda::EFase::Derrota; }

TArray<FFigura> AHordaMundo::Figuras() const
{
	TArray<FFigura> Salen;
	for (const horda::Soldado& S : Juego->soldados)
	{
		if (!S.Vivo()) continue;
		const horda::ETropa T = TipoDe(*Juego, S.escuadra);
		FFigura F;
		F.Escuadra = S.escuadra;
		F.Donde = AUnreal(S.p);
		F.Vida = S.vida / horda::Mundo::Ficha(T).vida;
		F.bTanque = T == horda::ETropa::Tanque;
		Salen.Add(F);
	}
	return Salen;
}

void AHordaMundo::DelMismoTipo(int32 Escuadra, TSet<int32>& Salen) const
{
	const horda::ETropa T = TipoDe(*Juego, Escuadra);
	for (const horda::Escuadra& E : Juego->escuadras) if (E.tipo == T) Salen.Add(E.id);
}

void AHordaMundo::Avisa(const FString& Texto)
{
	Aviso = Texto;
	AvisoHasta = FPlatformTime::Seconds() + 5.0;
}

// ------------------------------------------------------------------ cada fotograma

void AHordaMundo::Tick(float Dt)
{
	Super::Tick(Dt);
	SonidosAhora = 0;
	const float Paso = bPausa ? 0.f : FMath::Min(Dt, 0.1f) * Ritmo;
	if (Paso > 0.f)
	{
		// pasos cortos: el resultado no depende de los fotogramas por segundo
		const int32 Trozos = FMath::Max(1, FMath::CeilToInt(Paso / 0.034f));
		for (int32 I = 0; I < Trozos; I++)
		{
			Juego->Paso(Paso / Trozos);
			for (const horda::Suceso& S : Juego->sucesos) Atiende(S);
		}
	}
	Sincroniza(Paso);
	Marcas();
	PasoEfectos(Paso);
}

FCuerpo& AHordaMundo::Cuerpo(int32 Id, const FString& Modelo, const FString& Familia)
{
	FCuerpo& C = Cuerpos.FindOrAdd(Id);
	C.bVisto = true;
	if (C.Malla || C.Casco) return C;

	C.Modelo = Modelo;
	C.Familia = Familia;
	if (Modelo == TROPA[3])
	{
		UStaticMesh* Cubo = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
		UStaticMesh* A = Carga<UStaticMesh>(TEXT("Escenario"), TEXT("SM_tank_hull"));
		UStaticMesh* B = Carga<UStaticMesh>(TEXT("Escenario"), TEXT("SM_tank_turret"));
		C.Casco = Pieza(A ? A : Cubo, nullptr, true);
		C.Torre = Pieza(B ? B : Cubo, nullptr, true);
		if (A) Viste(C.Casco);
		if (B) Viste(C.Torre);
		return C;
	}

	TArray<USkeletalMeshComponent*>& Hay = Reserva.FindOrAdd(Modelo);
	if (Hay.Num() > 0)
	{
		C.Malla = Hay.Pop();
		C.Malla->SetVisibility(true);
		C.Malla->SetComponentTickEnabled(true);
		return C;
	}
	C.Malla = NewObject<USkeletalMeshComponent>(this);
	C.Malla->SetMobility(EComponentMobility::Movable);
	C.Malla->SetupAttachment(RootComponent);
	C.Malla->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C.Malla->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::OnlyTickPoseWhenRendered;
	C.Malla->bEnableUpdateRateOptimizations = true;
	AddInstanceComponent(C.Malla);
	C.Malla->RegisterComponent();
	if (USkeletalMesh* Forma = Carga<USkeletalMesh>(TEXT("Personajes"), TEXT("SK_") + Modelo))
	{
		C.Malla->SetSkeletalMeshAsset(Forma);
		Viste(C.Malla);
		// la ropa de cada infectado va teñida y gastada a su manera, para que no parezcan copias
		const int32 Ropa = C.Malla->GetMaterialIndex(Modelo == TEXT("z_runner") ? TEXT("M_zhombre2") : Modelo.StartsWith(TEXT("z_woman")) ? TEXT("M_zmujer") : TEXT("M_zhombre"));
		if (Modelo.StartsWith(TEXT("z_")) && Ropa != INDEX_NONE)
		{
			const FLinearColor TINTE[] = { { 1.f, 1.f, 1.f }, { 0.62f, 0.72f, 0.86f }, { 0.78f, 0.86f, 0.62f }, { 0.92f, 0.76f, 0.56f }, { 0.58f, 0.58f, 0.6f }, { 0.86f, 0.9f, 0.94f }, { 0.7f, 0.56f, 0.5f } };
			const float Luz = Dado.FRandRange(0.72f, 1.05f);
			const FLinearColor T = TINTE[Dado.RandRange(0, 6)];
			if (UMaterialInstanceDynamic* D = C.Malla->CreateDynamicMaterialInstance(Ropa)) D->SetVectorParameterValue(TEXT("Tinte"), FLinearColor(T.R * Luz, T.G * Luz, T.B * Luz));
		}
	}
	return C;
}

void AHordaMundo::Guarda(FCuerpo& C)
{
	if (C.Malla)
	{
		C.Malla->SetVisibility(false);
		C.Malla->SetComponentTickEnabled(false);
		Reserva.FindOrAdd(C.Modelo).Add(C.Malla);
	}
	if (C.Casco) C.Casco->DestroyComponent();
	if (C.Torre) C.Torre->DestroyComponent();
	C = FCuerpo();
}

/** Pone un movimiento y ajusta su ritmo a lo que avanza la figura, para que los pies no resbalen. */
void AHordaMundo::Mueve(FCuerpo& C, const TCHAR* Movimiento, bool bBucle, float Paso, uint32 Azar)
{
	if (!C.Malla) return;
	const FString Nombre = C.Familia + TEXT("_") + Movimiento;
	if (C.Movimiento != Nombre)
	{
		C.Movimiento = Nombre;
		UAnimSequence* A = Carga<UAnimSequence>(TEXT("Movimientos"), TEXT("A_") + Nombre);
		if (!A) return;
		C.Malla->PlayAnimation(A, bBucle);
		if (bBucle) C.Malla->SetPosition(A->GetPlayLength() * static_cast<float>(Azar % 97u) / 97.f, false);
	}
	float Compas = 1.f;
	if (Paso > 0.f)
	{
		for (const FMovimiento& M : MOVIMIENTOS) if (Nombre == M.Nombre) { Compas = FMath::Clamp(Paso * M.Segundos / M.Metros, 0.45f, 2.4f); break; }
	}
	C.Malla->SetPlayRate(bPausa ? 0.f : Compas * Ritmo);
}

void AHordaMundo::Sincroniza(float Dt)
{
	using horda::EPose;
	for (TPair<int32, FCuerpo>& C : Cuerpos) C.Value.bVisto = false;

	for (const horda::Soldado& S : Juego->soldados)
	{
		// una escuadra perdida desaparece de la lista: su gente conserva el cuerpo que tenía
		const FCuerpo* Ya = Cuerpos.Find(S.id);
		const FString Modelo = Ya && !Ya->Modelo.IsEmpty() ? Ya->Modelo : FString(TROPA[static_cast<int32>(TipoDe(*Juego, S.escuadra))]);
		FCuerpo& C = Cuerpo(S.id, Modelo, Modelo);
		const uint32 V = static_cast<uint32>(S.id);
		if (C.Casco)
		{
			const FRotator Casco = AGiro(S.giro);
			const bool bRoto = !S.Vivo();
			const FVector P = AUnreal(S.p) - FVector(0.f, 0.f, bRoto ? 18.f : 0.f);
			C.Casco->SetWorldLocationAndRotation(P, Casco);
			C.Torre->SetWorldLocationAndRotation(P + Casco.RotateVector(FVector(0.f, 10.f, 152.f)), bRoto ? FRotator(4.f, Casco.Yaw + 24.f, 6.f) : AGiro(S.torreta));
			continue;
		}
		C.Malla->SetWorldLocationAndRotation(AUnreal(S.p), AGiro(S.giro));
		const TCHAR* Cae[] = { TEXT("die_a"), TEXT("die_a_v2"), TEXT("die_b") };
		switch (S.pose)
		{
		case EPose::Muere: Mueve(C, Cae[V % 3u], false, 0.f, V); break;
		case EPose::Corre: Mueve(C, V % 2u ? TEXT("run") : TEXT("run_v2"), true, S.dv, V * 31u); break;
		case EPose::Dispara: Mueve(C, V % 2u ? TEXT("fire") : TEXT("fire_v2"), true, 0.f, V * 17u); break;
		case EPose::Recarga: Mueve(C, TEXT("reload"), false, 0.f, V); break;
		default: Mueve(C, V % 2u ? TEXT("idle") : TEXT("idle_v2"), true, 0.f, V * 13u); break;
		}
	}

	for (const horda::Infectado& Q : Juego->infectados)
	{
		const uint32 V = static_cast<uint32>(Q.variante);
		FString Familia, Modelo;
		switch (Q.tipo)
		{
		case horda::EBicho::Mujer: Familia = TEXT("z_woman"); Modelo = V % 2u ? TEXT("z_woman") : TEXT("z_woman_v1"); break;
		case horda::EBicho::Corredor: Familia = Modelo = TEXT("z_runner"); break;
		case horda::EBicho::Bruto: Familia = Modelo = TEXT("z_brute"); break;
		default: Familia = TEXT("z_man"); Modelo = V % 3u == 0u ? TEXT("z_man") : V % 3u == 1u ? TEXT("z_man_v1") : TEXT("z_man_v3"); break;
		}
		FCuerpo& C = Cuerpo(Q.id, Modelo, Familia);
		// al final los caídos se hunden en la arena
		const float Hunde = Q.muerto > 11.f ? (Q.muerto - 11.f) * 0.2f : 0.f;
		const float Talla = Q.tipo == horda::EBicho::Bruto ? 1.f : 0.95f + 0.1f * static_cast<float>(V % 11u) / 10.f;
		C.Malla->SetWorldLocationAndRotation(AUnreal(Q.p, -Hunde), AGiro(Q.giro));
		C.Malla->SetWorldScale3D(FVector(Talla));
		const TCHAR* Anda[] = { TEXT("walk"), TEXT("walk_v2"), TEXT("walk_v3"), TEXT("walk_v5") };
		const TCHAR* Cae[] = { TEXT("die_a"), TEXT("die_a_v3"), TEXT("die_b"), TEXT("die_c"), TEXT("die_d") };
		switch (Q.pose)
		{
		case EPose::Muere: Mueve(C, Cae[V % 5u], false, 0.f, V); break;
		case EPose::Corre: Mueve(C, V % 2u ? TEXT("run") : TEXT("run_v2"), true, Q.dv, V); break;
		case EPose::Ataca: Mueve(C, V % 2u ? TEXT("attack") : TEXT("attack_v2"), true, 0.f, 0u); break;
		case EPose::Golpe: Mueve(C, TEXT("hit"), false, 0.f, 0u); break;
		case EPose::Sale: Mueve(C, TEXT("rise"), false, 0.f, 0u); break;
		default: Mueve(C, Anda[V % 4u], true, Q.dv, V); break;
		}
	}

	for (auto It = Cuerpos.CreateIterator(); It; ++It)
	{
		if (It.Value().bVisto) continue;
		Guarda(It.Value());
		It.RemoveCurrent();
	}
}

/** Aros bajo la tropa elegida, círculo del apoyo que se está señalando y proyectiles en el aire. */
void AHordaMundo::Marcas()
{
	const AHordaMando* Mando = Cast<AHordaMando>(UGameplayStatics::GetPlayerController(this, 0));
	UStaticMesh* Plano = Carga<UStaticMesh>(TEXT("Escenario"), TEXT("SM_plano"));
	int32 N = 0;
	auto Aro = [&](FVector Donde, float Ancho)
	{
		if (!Plano) return;
		if (N >= Aros.Num()) Aros.Add(Pieza(Plano, Material(TEXT("M_Aro")), false));
		Aros[N]->SetVisibility(true);
		Aros[N]->SetWorldLocation(FVector(Donde.X, Donde.Y, 7.f));
		Aros[N++]->SetWorldScale3D(FVector(Ancho, Ancho, 1.f));
	};
	if (Mando)
	{
		for (const FFigura& F : Figuras()) if (Mando->Elegidas.Contains(F.Escuadra)) Aro(F.Donde, F.bTanque ? 9.f : 1.5f);
		if (Mando->Apoyo != EApoyo::Nada && Mando->bSenala) Aro(Mando->Senala, Mando->Apoyo == EApoyo::Misil ? 26.f : 14.f);
	}
	for (int32 I = N; I < Aros.Num(); I++) Aros[I]->SetVisibility(false);

	UStaticMesh* Bala = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cone.Cone"));
	N = 0;
	for (const horda::Proyectil& P : Juego->proyectiles)
	{
		if (P.radio < 5.1f || P.falta > 1.6f || !Bala) continue; // los del tanque van demasiado rápido para verse
		if (N >= Bombas.Num()) Bombas.Add(Pieza(Bala, Material(TEXT("M_Traza")), false));
		const float Gordo = P.radio > 9.f ? 0.7f : 0.22f;
		Bombas[N]->SetVisibility(true);
		Bombas[N]->SetWorldLocationAndRotation(AUnreal(P.p, P.falta * 95.f), FRotator(180.f, 0.f, 0.f));
		Bombas[N++]->SetWorldScale3D(FVector(Gordo, Gordo, Gordo * 5.f));
	}
	for (int32 I = N; I < Bombas.Num(); I++) Bombas[I]->SetVisibility(false);
}

// ------------------------------------------------------------------ sucesos

void AHordaMundo::Atiende(const horda::Suceso& S)
{
	using horda::ESuceso;
	const FVector A = AUnreal(S.a), B = AUnreal(S.b);
	switch (S.tipo)
	{
	case ESuceso::Disparo:
	{
		const FVector Hacia = (B - A).GetSafeNormal2D();
		const FVector Boca = A + Hacia * 95.f + FVector(0.f, 0.f, 138.f);
		if (FEfecto* F = Efecto(FEfecto::EClase::Fogonazo, Boca, S.dato == 2 ? 1.1f : 0.75f, 0.055f)) F->Vuelta = Dado.FRandRange(0.f, 360.f);
		if (S.dato != 1 || Dado.FRand() < 0.5f) if (FEfecto* T = Efecto(FEfecto::EClase::Traza, Boca, 1.f, FMath::Max(0.03f, S.fuerza / 320.f))) T->B = B + FVector(0.f, 0.f, 115.f);
		if (Dado.FRand() < 0.35f) Destella(Boca, 9000.f, 700.f);
		if (S.dato == 1) Suena(TEXT("ametralladora"), 3, A, 0.5f);
		else if (S.dato == 2) Suena(TEXT("tirador"), 2, A, 0.85f);
		else Suena(TEXT("rifle"), 3, A, 0.5f);
		break;
	}
	case ESuceso::Canonazo:
	{
		const FVector Boca = A + (B - A).GetSafeNormal2D() * 620.f + FVector(0.f, 0.f, 215.f);
		if (FEfecto* F = Efecto(FEfecto::EClase::Fogonazo, Boca, 4.2f, 0.11f)) F->Vuelta = Dado.FRandRange(0.f, 360.f);
		if (FEfecto* T = Efecto(FEfecto::EClase::Traza, Boca, 2.4f, FMath::Max(0.03f, S.fuerza / 260.f))) T->B = B + FVector(0.f, 0.f, 60.f);
		Destella(Boca, 30000.f, 2200.f);
		Suena(TEXT("canon"), 2, A, 1.f);
		break;
	}
	case ESuceso::Explosion: Estalla(A, S.fuerza); break;
	case ESuceso::Mordisco:
		if (S.dato == 0) Suena(TEXT("mordisco"), 1, A, 0.5f, 0.7f); else Suena(TEXT("mordisco"), 1, A, 0.7f);
		break;
	case ESuceso::Cae: if (Dado.FRand() < 0.4f) Suena(TEXT("muere"), 2, A, 0.6f, S.dato == 3 ? 0.6f : 1.f); break;
	case ESuceso::Muere: Suena(TEXT("baja"), 2, A, 0.8f); Avisa(S.dato == 3 ? TEXT("¡Hemos perdido el tanque!") : TEXT("¡Hombre caído!")); break;
	case ESuceso::Ruge: Suena(TEXT("grunido"), 4, A, 1.f, 0.55f); Avisa(TEXT("Contacto grande acercándose. ¡Es un bruto!")); break;
	case ESuceso::Oleada: SuenaAqui(TEXT("oleada"), 1, 0.8f); Avisa(FString::Printf(TEXT("Oleada %d de %d. ¡Ya vienen!"), Juego->oleada, horda::Mundo::OLEADAS)); break;
	case ESuceso::Golpe: break;
	case ESuceso::Compra: break;
	case ESuceso::Victoria: SuenaAqui(TEXT("victoria"), 1, 0.9f); Avisa(TEXT("Sector despejado. Buen trabajo a todos.")); break;
	case ESuceso::Derrota: SuenaAqui(TEXT("derrota"), 1, 0.9f); Estalla(AUnreal(Juego->mando), 12.f); Avisa(TEXT("El puesto de mando ha caído...")); break;
	}
}

void AHordaMundo::Estalla(FVector Donde, float Radio)
{
	const float K = Radio / 5.f;
	if (FEfecto* E = Efecto(FEfecto::EClase::Explosion, Donde, K, 2.9f)) E->Vuelta = Dado.RandRange(0, 1);
	if (FEfecto* C = Efecto(FEfecto::EClase::Crater, FVector(Donde.X, Donde.Y, 3.f + Dado.FRandRange(0.f, 2.f)), Radio * 0.95f, 60.f)) C->Vuelta = Dado.FRandRange(0.f, 360.f);
	Destella(Donde + FVector(0.f, 0.f, 260.f), 90000.f * K, 3200.f * K);
	Suena(Radio > 9.f ? TEXT("explosion_grande") : TEXT("explosion"), Radio > 9.f ? 1 : 3, Donde, 1.f);
	if (AHordaCamara* C = Cast<AHordaCamara>(UGameplayStatics::GetPlayerPawn(this, 0))) C->Sacude(Donde, FMath::Min(1.6f, 0.5f * K));
}

void AHordaMundo::Destella(FVector Donde, float Fuerza, float Radio)
{
	int32 Mejor = 0;
	for (int32 I = 1; I < Luces.Num(); I++) if (LuzVida[I] < LuzVida[Mejor]) Mejor = I;
	if (!Luces.IsValidIndex(Mejor)) return;
	Luces[Mejor]->SetWorldLocation(Donde);
	Luces[Mejor]->SetAttenuationRadius(Radio);
	Luces[Mejor]->SetIntensity(Fuerza);
	LuzVida[Mejor] = Fuerza > 20000.f ? 0.35f : 0.06f;
}

FEfecto* AHordaMundo::Efecto(FEfecto::EClase Clase, FVector A, float Medida, float Vida)
{
	static const TCHAR* MATERIAL[] = { TEXT("M_Explosion"), TEXT("M_Fogonazo"), TEXT("M_Traza"), TEXT("M_Crater"), TEXT("M_Aro") };
	const int32 K = static_cast<int32>(Clase);
	UStaticMesh* Forma = Clase == FEfecto::EClase::Traza ? LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube")) : Carga<UStaticMesh>(TEXT("Escenario"), TEXT("SM_plano"));
	UMaterialInterface* Mat = Material(MATERIAL[K]);
	if (!Forma || !Mat || Efectos.Num() > 260) return nullptr;

	FEfecto E;
	if (Libres[K].Num() > 0) E = Libres[K].Pop();
	else
	{
		E.Malla = Pieza(Forma, Mat, false);
		E.Material = E.Malla->CreateDynamicMaterialInstance(0, Mat);
	}
	E.Clase = Clase;
	E.A = E.B = A;
	E.Medida = Medida;
	E.Vida = Vida;
	E.Tiempo = 0.f;
	E.Vuelta = 0.f;
	return &Efectos.Add_GetRef(E);
}

void AHordaMundo::PasoEfectos(float Dt)
{
	const APlayerCameraManager* Vista = UGameplayStatics::GetPlayerCameraManager(this, 0);
	if (!Vista) return;
	const FVector Ojo = Vista->GetCameraLocation();
	const FVector Derecha = FRotationMatrix(Vista->GetCameraRotation()).GetScaledAxis(EAxis::Y);

	for (int32 I = 0; I < Luces.Num(); I++)
	{
		LuzVida[I] -= Dt;
		if (Luces[I]->Intensity > 0.f) Luces[I]->SetIntensity(LuzVida[I] <= 0.f ? 0.f : Luces[I]->Intensity * FMath::Exp(-Dt * 9.f));
	}

	for (int32 I = Efectos.Num() - 1; I >= 0; I--)
	{
		FEfecto& E = Efectos[I];
		const bool bNuevo = E.Tiempo == 0.f;
		E.Tiempo += Dt;
		const float K = E.Tiempo / E.Vida;
		if (K >= 1.f)
		{
			E.Malla->SetVisibility(false);
			Libres[static_cast<int32>(E.Clase)].Add(E);
			Efectos.RemoveAtSwap(I);
			continue;
		}
		switch (E.Clase)
		{
		case FEfecto::EClase::Explosion:
		{
			int32 J = 0;
			while (J < 7 && HUMO[J + 1][0] < K) J++;
			const float F = FMath::Clamp((K - HUMO[J][0]) / (HUMO[J + 1][0] - HUMO[J][0]), 0.f, 1.f);
			const float Ancho = FMath::Lerp(HUMO[J][1], HUMO[J + 1][1], F) * E.Medida, Sube = FMath::Lerp(HUMO[J][2], HUMO[J + 1][2], F) * E.Medida;
			const FVector P = E.A + FVector(0.f, 0.f, Sube * 100.f + 60.f), Hacia = (Ojo - P).GetSafeNormal();
			E.Malla->SetWorldLocationAndRotation(P + Hacia * 150.f, FRotationMatrix::MakeFromZX(Hacia, Derecha).Rotator());
			E.Malla->SetWorldScale3D(FVector(Ancho, Ancho, 1.f));
			// 32 dibujos: van deprisa al principio y despacio al final
			const float Dibujo = 31.f * FMath::Pow(K, 0.625f);
			const int32 D0 = FMath::FloorToInt(Dibujo), D1 = FMath::Min(31, D0 + 1), Desde = E.Vuelta > 0.5f ? 32 : 0;
			E.Material->SetVectorParameterValue(TEXT("CeldaA"), FLinearColor((Desde + D0) % 8, (Desde + D0) / 8, 0.f));
			E.Material->SetVectorParameterValue(TEXT("CeldaB"), FLinearColor((Desde + D1) % 8, (Desde + D1) / 8, 0.f));
			E.Material->SetScalarParameterValue(TEXT("Mezcla"), Dibujo - D0);
			E.Material->SetScalarParameterValue(TEXT("Alfa"), FMath::Clamp((1.f - K) * 2.4f, 0.f, 1.f));
			break;
		}
		case FEfecto::EClase::Fogonazo:
		{
			const FVector Hacia = (Ojo - E.A).GetSafeNormal();
			E.Malla->SetWorldLocationAndRotation(E.A, FRotationMatrix::MakeFromZX(Hacia, Derecha.RotateAngleAxis(E.Vuelta, Hacia)).Rotator());
			E.Malla->SetWorldScale3D(FVector(E.Medida, E.Medida, 1.f));
			E.Material->SetScalarParameterValue(TEXT("Alfa"), 1.f - K);
			break;
		}
		case FEfecto::EClase::Traza:
		{
			const FVector Va = (E.B - E.A).GetSafeNormal();
			const float Trozo = FMath::Min(280.f, static_cast<float>(FVector::Dist(E.A, E.B)) * 0.5f);
			E.Malla->SetWorldLocationAndRotation(FMath::Lerp(E.A, E.B, static_cast<double>(K)), Va.Rotation());
			E.Malla->SetWorldScale3D(FVector(Trozo / 100.f, 0.022f * E.Medida, 0.022f * E.Medida));
			break;
		}
		case FEfecto::EClase::Crater:
			if (bNuevo) { E.Malla->SetWorldLocationAndRotation(E.A, FRotator(0.f, E.Vuelta, 0.f)); E.Malla->SetWorldScale3D(FVector(E.Medida, E.Medida, 1.f)); }
			E.Material->SetScalarParameterValue(TEXT("Alfa"), FMath::Min(1.f, FMath::Min(E.Tiempo * 5.f, (1.f - K) * 6.f)));
			break;
		case FEfecto::EClase::Marca:
		{
			const float M = E.Medida * (1.f - 0.55f * K);
			E.Malla->SetWorldLocation(E.A);
			E.Malla->SetWorldScale3D(FVector(M, M, 1.f));
			E.Material->SetScalarParameterValue(TEXT("Alfa"), 1.f - K);
			break;
		}
		}
		if (bNuevo) E.Malla->SetVisibility(true);
	}
}

// ------------------------------------------------------------------ sonido

void AHordaMundo::Suena(const TCHAR* Nombre, int32 Tomas, FVector Donde, float Volumen, float Tono)
{
	if (++SonidosAhora > 5) return; // en un mismo fotograma no se distinguen más
	if (USoundBase* S = Carga<USoundBase>(TEXT("Sonidos"), FString::Printf(TEXT("S_%s_%d"), Nombre, Dado.RandRange(1, Tomas)))) UGameplayStatics::PlaySoundAtLocation(this, S, Donde, Volumen, Tono * Dado.FRandRange(0.95f, 1.06f), 0.f, Lejania);
}

void AHordaMundo::SuenaAqui(const TCHAR* Nombre, int32 Tomas, float Volumen)
{
	if (USoundBase* S = Carga<USoundBase>(TEXT("Sonidos"), FString::Printf(TEXT("S_%s_%d"), Nombre, Dado.RandRange(1, Tomas)))) UGameplayStatics::PlaySound2D(this, S, Volumen);
}
