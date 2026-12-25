#include "HordaPantalla.h"

#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Fonts/SlateFontInfo.h"
#include "HordaMando.h"
#include "HordaMundo.h"

namespace
{
	const FLinearColor FONDO(0.012f, 0.016f, 0.02f, 0.78f), CLARO(0.92f, 0.94f, 0.9f), TENUE(0.62f, 0.66f, 0.62f), AMBAR(1.f, 0.66f, 0.16f), VERDE(0.35f, 0.85f, 0.35f), ROJO(0.95f, 0.2f, 0.12f);
}

FName AHordaPantalla::BotonEn(FVector2D P) const
{
	for (const FBoton& B : Botones) if (B.Sitio.IsInside(P)) return B.Nombre;
	return NAME_None;
}

void AHordaPantalla::Caja(float X, float Y, float W, float H, FLinearColor Color)
{
	FCanvasTileItem Cosa(FVector2D(X, Y), FVector2D(W, H), Color);
	Cosa.BlendMode = SE_BLEND_Translucent;
	Canvas->DrawItem(Cosa);
}

void AHordaPantalla::Texto(const FString& T, float X, float Y, float Talla, FLinearColor Color, bool bCentro)
{
	if (!Letra) return;
	FCanvasTextItem Cosa(FVector2D(X, Y), FText::FromString(T), FSlateFontInfo(Letra.Get(), Talla * E), Color);
	Cosa.bCentreX = bCentro;
	Cosa.EnableShadow(FLinearColor(0.f, 0.f, 0.f, 0.8f));
	Canvas->DrawItem(Cosa);
}

void AHordaPantalla::Barra(float X, float Y, float W, float H, float Parte, FLinearColor Color)
{
	Caja(X, Y, W, H, FLinearColor(0.f, 0.f, 0.f, 0.7f));
	Caja(X + 1.f, Y + 1.f, (W - 2.f) * FMath::Clamp(Parte, 0.f, 1.f), H - 2.f, Color);
}

void AHordaPantalla::Boton(const TCHAR* Nombre, const FString& Tecla, const FString& Titulo, const FString& Pie, float X, float Y, float W, float H, bool bVale, float Lleno, bool bActivo)
{
	Caja(X, Y, W, H, bActivo ? FLinearColor(0.35f, 0.2f, 0.02f, 0.9f) : FONDO);
	if (Lleno < 1.f) Caja(X, Y + H * Lleno, W, H * (1.f - Lleno), FLinearColor(0.f, 0.f, 0.f, 0.5f));
	Caja(X, Y, W, 2.f * E, bVale ? AMBAR : TENUE);
	Texto(Tecla, X + 8.f * E, Y + 7.f * E, 12.f, AMBAR);
	Texto(Titulo, X + W / 2.f, Y + 22.f * E, 13.f, bVale ? CLARO : TENUE, true);
	Texto(Pie, X + W / 2.f, Y + 44.f * E, 11.f, bVale ? AMBAR : TENUE, true);
	FBoton B;
	B.Sitio = FBox2D(FVector2D(X, Y), FVector2D(X + W, Y + H));
	B.Nombre = FName(Nombre);
	Botones.Add(B);
}

void AHordaPantalla::DrawHUD()
{
	Super::DrawHUD();
	AHordaMando* Mando = Cast<AHordaMando>(GetOwningPlayerController());
	AHordaMundo* Mundo = Mando ? Mando->Mundo() : nullptr;
	const horda::Mundo* M = Mundo ? Mundo->Partida() : nullptr;
	if (!Canvas || !M) return;
	if (!Letra)
	{
		Letra = LoadObject<UFont>(nullptr, TEXT("/Engine/EngineFonts/Roboto.Roboto"));
		if (!Letra && GEngine) Letra = GEngine->GetLargeFont();
	}
	Botones.Reset();
	const float W = static_cast<float>(Canvas->SizeX), H = static_cast<float>(Canvas->SizeY);
	E = FMath::Max(0.6f, H / 1080.f);

	Figuras(Mundo, Mando);

	// arriba: oleada, puesto de mando y fondos
	const float A = 640.f * E, X0 = W / 2.f - A / 2.f, Y0 = 14.f * E;
	Caja(X0, Y0, A, 66.f * E, FONDO);
	const FString Fase = M->fase == horda::EFase::Espera ? FString::Printf(TEXT("La oleada %d llega en %d s"), M->oleada + 1, FMath::CeilToInt(M->cuenta))
		: FString::Printf(TEXT("Oleada %d de %d  ·  quedan %d"), M->oleada, horda::Mundo::OLEADAS, M->Vivos() + M->porSalir);
	Texto(Fase, W / 2.f, Y0 + 8.f * E, 17.f, CLARO, true);
	Texto(TEXT("Puesto de mando"), X0 + 16.f * E, Y0 + 38.f * E, 11.f, TENUE);
	const float Queda = M->base / M->baseMax;
	Barra(X0 + 140.f * E, Y0 + 41.f * E, 330.f * E, 12.f * E, Queda, Queda > 0.5f ? VERDE : Queda > 0.25f ? AMBAR : ROJO);
	Texto(FString::Printf(TEXT("%d $"), FMath::FloorToInt(M->dinero)), X0 + 560.f * E, Y0 + 34.f * E, 17.f, AMBAR, true);

	// abajo: compras a la izquierda, apoyo a la derecha
	const float BW = 132.f * E, BH = 68.f * E, Hueco = 8.f * E, BY = H - BH - 16.f * E;
	const TCHAR* Claves[] = { TEXT("Fusileros"), TEXT("Ametralladora"), TEXT("Tirador"), TEXT("Tanque") };
	for (int32 I = 0; I < 4; I++)
	{
		const horda::FichaTropa& F = horda::Mundo::Ficha(static_cast<horda::ETropa>(I));
		Boton(Claves[I], FString::FromInt(I + 1), Claves[I], FString::Printf(TEXT("%d $"), F.precio), 16.f * E + I * (BW + Hueco), BY, BW, BH, M->dinero >= F.precio, 1.f, false);
	}
	auto Espera = [](float S) { return S > 0.f ? FString::Printf(TEXT("%d s"), FMath::CeilToInt(S)) : FString(TEXT("Listo")); };
	float X = W - 16.f * E - BW;
	Boton(TEXT("Misil"), TEXT("E"), TEXT("Misil"), Espera(M->esperaMisil), X, BY, BW, BH, M->esperaMisil <= 0.f, 1.f - M->esperaMisil / 60.f, Mando->Apoyo == EApoyo::Misil);
	X -= BW + Hueco;
	Boton(TEXT("Mortero"), TEXT("Q"), TEXT("Mortero"), Espera(M->esperaMortero), X, BY, BW, BH, M->esperaMortero <= 0.f, 1.f - M->esperaMortero / 18.f, Mando->Apoyo == EApoyo::Mortero);
	if (M->fase == horda::EFase::Espera)
	{
		X -= BW + Hueco;
		Boton(TEXT("Oleada"), TEXT("Espacio"), TEXT("Que vengan"), TEXT("Paga extra"), X, BY, BW, BH, true, 1.f, false);
	}
	Texto(FString::Printf(TEXT("Escuadras %d/%d   Abatidos %d   Bajas %d"), static_cast<int32>(M->escuadras.size()), horda::Mundo::TOPE_ESCUADRAS, M->abatidos, M->bajas), 18.f * E, BY - 26.f * E, 12.f, TENUE);

	// aviso de radio
	if (FPlatformTime::Seconds() < Mundo->AvisoHasta && !Mundo->Aviso.IsEmpty()) Texto(Mundo->Aviso, W / 2.f, Y0 + 82.f * E, 16.f, CLARO, true);
	if (Mando->Apoyo != EApoyo::Nada) Texto(TEXT("Señala el objetivo con el botón izquierdo"), W / 2.f, BY - 40.f * E, 15.f, AMBAR, true);
	if (Mundo->bPausa) Texto(TEXT("PAUSA"), W / 2.f, H * 0.42f, 44.f, CLARO, true);
	if (Mundo->Ritmo > 1.f) Texto(TEXT("x2"), W - 60.f * E, 20.f * E, 22.f, AMBAR);

	if (Mundo->Acabada())
	{
		const bool bGana = M->fase == horda::EFase::Victoria;
		Caja(0.f, H * 0.34f, W, 190.f * E, FLinearColor(0.f, 0.f, 0.f, 0.72f));
		Texto(bGana ? TEXT("SECTOR DESPEJADO") : TEXT("EL PUESTO HA CAÍDO"), W / 2.f, H * 0.34f + 24.f * E, 44.f, bGana ? VERDE : ROJO, true);
		Texto(FString::Printf(TEXT("Oleada %d  ·  %d abatidos  ·  %d bajas"), M->oleada, M->abatidos, M->bajas), W / 2.f, H * 0.34f + 100.f * E, 18.f, CLARO, true);
		Texto(TEXT("Pulsa R para jugar otra vez"), W / 2.f, H * 0.34f + 138.f * E, 15.f, AMBAR, true);
	}
	else if (Mando->bAyuda) Ayuda(W, H);

	if (!Mundo->HayArte()) Texto(TEXT("Faltan los modelos: cierra Unreal y abre el proyecto con Abrir.bat"), W / 2.f, H * 0.28f, 20.f, ROJO, true);

	if (Mando->bCaja)
	{
		const FVector2D P = Mando->CajaA, Q = Mando->CajaB;
		const float BX = static_cast<float>(FMath::Min(P.X, Q.X)), BZ = static_cast<float>(FMath::Min(P.Y, Q.Y)), CW = static_cast<float>(FMath::Abs(P.X - Q.X)), CH = static_cast<float>(FMath::Abs(P.Y - Q.Y));
		Caja(BX, BZ, CW, CH, FLinearColor(0.3f, 0.9f, 0.4f, 0.12f));
		Caja(BX, BZ, CW, 1.5f, VERDE);
		Caja(BX, BZ + CH, CW, 1.5f, VERDE);
		Caja(BX, BZ, 1.5f, CH, VERDE);
		Caja(BX + CW, BZ, 1.5f, CH, VERDE);
	}
}

/** Barra de vida sobre la tropa elegida o herida y sobre los brutos. */
void AHordaPantalla::Figuras(AHordaMundo* Mundo, AHordaMando* Mando)
{
	FVector2D S;
	for (const FFigura& F : Mundo->Figuras())
	{
		const bool bElegida = Mando->Elegidas.Contains(F.Escuadra);
		if (!bElegida && F.Vida > 0.98f) continue;
		if (!Mando->ProjectWorldLocationToScreen(F.Donde + FVector(0.f, 0.f, F.bTanque ? 340.f : 215.f), S)) continue;
		const float A = (F.bTanque ? 60.f : 26.f) * E;
		Barra(static_cast<float>(S.X) - A / 2.f, static_cast<float>(S.Y), A, 5.f * E, F.Vida, F.Vida > 0.5f ? VERDE : F.Vida > 0.25f ? AMBAR : ROJO);
	}
	for (const horda::Infectado& Q : Mundo->Partida()->infectados)
	{
		if (Q.tipo != horda::EBicho::Bruto || !Q.Vivo()) continue;
		if (!Mando->ProjectWorldLocationToScreen(FVector(Q.p.x * 100.f, Q.p.z * 100.f, 340.f), S)) continue;
		const float Tope = horda::Mundo::Ficha(Q.tipo).vida * (1.f + 0.06f * static_cast<float>(Mundo->Partida()->oleada - 1));
		Barra(static_cast<float>(S.X) - 36.f * E, static_cast<float>(S.Y), 72.f * E, 6.f * E, Q.vida / Tope, ROJO);
	}
}

void AHordaPantalla::Ayuda(float W, float H)
{
	const TCHAR* Lineas[] = { TEXT("Arrastra: elegir tropa"), TEXT("Clic derecho: mandarla ahí"), TEXT("1 2 3 4: comprar"), TEXT("Q mortero   E misil"), TEXT("WASD y rueda: cámara"), TEXT("Z X: girar"), TEXT("Tab: velocidad   P: pausa"), TEXT("H: quitar esta ayuda") };
	const float A = 270.f * E, X = W - A - 16.f * E, Y = 80.f * E;
	Caja(X, Y, A, 24.f * E * UE_ARRAY_COUNT(Lineas) + 20.f * E, FONDO);
	int32 I = 0;
	for (const TCHAR* L : Lineas) Texto(L, X + 14.f * E, Y + 10.f * E + 24.f * E * I++, 13.f, CLARO);
}
