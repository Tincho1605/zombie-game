#include "HordaMando.h"

#include "EngineUtils.h"
#include "HordaCamara.h"
#include "HordaMundo.h"
#include "HordaPantalla.h"
#include "InputCoreTypes.h"

AHordaMando::AHordaMando()
{
	bShowMouseCursor = true;
	PrimaryActorTick.bCanEverTick = true;
}

void AHordaMando::BeginPlay()
{
	Super::BeginPlay();
	FInputModeGameAndUI Modo;
	Modo.SetHideCursorDuringCapture(false);
	SetInputMode(Modo);
}

AHordaMundo* AHordaMando::Mundo()
{
	if (!MundoVisto)
	{
		for (TActorIterator<AHordaMundo> It(GetWorld()); It; ++It) { MundoVisto = *It; break; }
	}
	return MundoVisto;
}

void AHordaMando::PlayerTick(float Dt)
{
	Super::PlayerTick(Dt);
	if (!Mundo()) return;

	Camara(Dt);
	Raton();

	struct FTecla { FKey Tecla; const TCHAR* Boton; };
	const FTecla Teclas[] = {
		{ EKeys::One, TEXT("Fusileros") }, { EKeys::Two, TEXT("Ametralladora") }, { EKeys::Three, TEXT("Tirador") }, { EKeys::Four, TEXT("Tanque") },
		{ EKeys::Q, TEXT("Mortero") }, { EKeys::E, TEXT("Misil") }, { EKeys::SpaceBar, TEXT("Oleada") }, { EKeys::R, TEXT("Otra") },
		{ EKeys::P, TEXT("Pausa") }, { EKeys::Tab, TEXT("Rapido") }, { EKeys::F, TEXT("Todas") }, { EKeys::H, TEXT("Ayuda") }, { EKeys::B, TEXT("Base") } };
	for (const FTecla& T : Teclas) if (WasInputKeyJustPressed(T.Tecla)) Pulsa(FName(T.Boton));
	if (WasInputKeyJustPressed(EKeys::Escape)) { Apoyo = EApoyo::Nada; Elegidas.Reset(); }
}

void AHordaMando::Camara(float Dt)
{
	AHordaCamara* C = Cast<AHordaCamara>(GetPawn());
	if (!C) return;

	FVector2D Va = FVector2D::ZeroVector;
	if (IsInputKeyDown(EKeys::W) || IsInputKeyDown(EKeys::Up)) Va.Y += 1.0;
	if (IsInputKeyDown(EKeys::S) || IsInputKeyDown(EKeys::Down)) Va.Y -= 1.0;
	if (IsInputKeyDown(EKeys::D) || IsInputKeyDown(EKeys::Right)) Va.X += 1.0;
	if (IsInputKeyDown(EKeys::A) || IsInputKeyDown(EKeys::Left)) Va.X -= 1.0;

	float X = 0.f, Y = 0.f;
	int32 Ancho = 0, Alto = 0;
	GetViewportSize(Ancho, Alto);
	const bool bDentro = GetMousePosition(X, Y);
	if (bDentro && !bCaja && Ancho > 0)
	{
		// al llegar al borde de la pantalla, la cámara avanza
		const float Borde = 6.f;
		if (X < Borde) Va.X -= 1.0;
		if (X > Ancho - Borde) Va.X += 1.0;
		if (Y < Borde) Va.Y += 1.0;
		if (Y > Alto - Borde) Va.Y -= 1.0;
	}
	if (!Va.IsNearlyZero()) C->Mueve(Va.GetSafeNormal(), Dt);

	if (IsInputKeyDown(EKeys::Z)) C->Gira(-80.f * Dt);
	if (IsInputKeyDown(EKeys::X)) C->Gira(80.f * Dt);
	if (IsInputKeyDown(EKeys::MiddleMouseButton)) C->Gira(static_cast<float>(X - RatonAntes.X) * 0.25f);
	if (WasInputKeyJustPressed(EKeys::MouseScrollUp)) C->Acerca(1.f);
	if (WasInputKeyJustPressed(EKeys::MouseScrollDown)) C->Acerca(-1.f);
	RatonAntes = FVector2D(X, Y);
}

void AHordaMando::Raton()
{
	AHordaMundo* M = Mundo();
	const FVector2D R = RatonAntes;

	// el punto del suelo que hay debajo del cursor
	FVector Ojo, Hacia;
	bSenala = DeprojectMousePositionToWorld(Ojo, Hacia) && Hacia.Z < -0.01;
	if (bSenala) Senala = Ojo - Hacia * (Ojo.Z / Hacia.Z);

	AHordaPantalla* Pantalla = Cast<AHordaPantalla>(GetHUD());
	if (WasInputKeyJustPressed(EKeys::LeftMouseButton))
	{
		const FName Boton = Pantalla ? Pantalla->BotonEn(R) : NAME_None;
		if (Boton != NAME_None) Pulsa(Boton);
		else if (Apoyo != EApoyo::Nada)
		{
			if (bSenala && M->PideApoyo(Apoyo == EApoyo::Misil, Senala)) Apoyo = EApoyo::Nada;
		}
		else { bBoton = true; CajaA = CajaB = R; }
	}
	if (bBoton)
	{
		CajaB = R;
		bCaja = FVector2D::Distance(CajaA, CajaB) > 8.0;
		if (!IsInputKeyDown(EKeys::LeftMouseButton)) { Elige(IsInputKeyDown(EKeys::LeftShift)); bBoton = bCaja = false; }
	}
	if (WasInputKeyJustPressed(EKeys::RightMouseButton))
	{
		if (Apoyo != EApoyo::Nada) Apoyo = EApoyo::Nada;
		else if (bSenala && Elegidas.Num() > 0) M->Ordena(Elegidas, Senala);
	}
}

void AHordaMando::Elige(bool bSuma)
{
	AHordaMundo* M = Mundo();
	const TArray<FFigura> Gente = M->Figuras();
	int32 Tocada = -1;
	double Cerca = 46.0;
	if (!bSuma) Elegidas.Reset();
	const FBox2D Caja(FVector2D(FMath::Min(CajaA.X, CajaB.X), FMath::Min(CajaA.Y, CajaB.Y)), FVector2D(FMath::Max(CajaA.X, CajaB.X), FMath::Max(CajaA.Y, CajaB.Y)));
	for (const FFigura& F : Gente)
	{
		FVector2D S;
		if (!ProjectWorldLocationToScreen(F.Donde + FVector(0.f, 0.f, 90.f), S)) continue;
		if (bCaja) { if (Caja.IsInside(S)) Elegidas.Add(F.Escuadra); }
		else if (const double D = FVector2D::Distance(S, CajaA) - (F.bTanque ? 40.0 : 0.0); D < Cerca) { Cerca = D; Tocada = F.Escuadra; }
	}
	if (Tocada < 0) return;

	// dos clics seguidos: todas las escuadras del mismo tipo
	const double Ahora = FPlatformTime::Seconds();
	Elegidas.Add(Tocada);
	if (Ahora - UltimoClic < 0.35) M->DelMismoTipo(Tocada, Elegidas);
	UltimoClic = Ahora;
}

void AHordaMando::Pulsa(FName Boton)
{
	AHordaMundo* M = Mundo();
	const FString B = Boton.ToString();
	if (B == TEXT("Fusileros")) M->Compra(0);
	else if (B == TEXT("Ametralladora")) M->Compra(1);
	else if (B == TEXT("Tirador")) M->Compra(2);
	else if (B == TEXT("Tanque")) M->Compra(3);
	else if (B == TEXT("Mortero")) Apoyo = Apoyo == EApoyo::Mortero ? EApoyo::Nada : EApoyo::Mortero;
	else if (B == TEXT("Misil")) Apoyo = Apoyo == EApoyo::Misil ? EApoyo::Nada : EApoyo::Misil;
	else if (B == TEXT("Oleada")) M->Adelanta();
	else if (B == TEXT("Otra")) { if (M->Acabada()) { Elegidas.Reset(); Apoyo = EApoyo::Nada; M->Empieza(); } }
	else if (B == TEXT("Pausa")) M->bPausa = !M->bPausa;
	else if (B == TEXT("Rapido")) M->Ritmo = M->Ritmo > 1.f ? 1.f : 2.f;
	else if (B == TEXT("Todas")) { Elegidas.Reset(); for (const FFigura& F : M->Figuras()) Elegidas.Add(F.Escuadra); }
	else if (B == TEXT("Ayuda")) bAyuda = !bAyuda;
	else if (B == TEXT("Base")) { if (AHordaCamara* C = Cast<AHordaCamara>(GetPawn())) C->Centra(FVector(0.f, 0.f, 0.f)); }
}
