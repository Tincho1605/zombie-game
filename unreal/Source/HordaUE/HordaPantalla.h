#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "HordaPantalla.generated.h"

class AHordaMando;
class AHordaMundo;
class UFont;

/** Lo que se dibuja encima: fondos, oleada, base, compras, apoyo, avisos y barras de vida. */
UCLASS()
class AHordaPantalla : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

	/** Nombre del botón que hay en ese punto de la pantalla, o NAME_None. */
	FName BotonEn(FVector2D P) const;

private:
	struct FBoton { FBox2D Sitio; FName Nombre; };

	void Caja(float X, float Y, float W, float H, FLinearColor Color);
	void Texto(const FString& T, float X, float Y, float Talla, FLinearColor Color, bool bCentro = false);
	void Boton(const TCHAR* Nombre, const FString& Tecla, const FString& Titulo, const FString& Pie, float X, float Y, float W, float H, bool bVale, float Lleno, bool bActivo);
	void Barra(float X, float Y, float W, float H, float Parte, FLinearColor Color);
	void Figuras(AHordaMundo* Mundo, AHordaMando* Mando);
	void Ayuda(float W, float H);

	UPROPERTY()
	TObjectPtr<UFont> Letra;

	TArray<FBoton> Botones;
	float E = 1.f; // tamaño de la interfaz según la pantalla
};
