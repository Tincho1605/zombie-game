#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "HordaMando.generated.h"

class AHordaMundo;

UENUM()
enum class EApoyo : uint8 { Nada, Mortero, Misil };

/** Ratón y teclado. Todo se lee cada fotograma, sin acciones que configurar en el editor. */
UCLASS()
class AHordaMando : public APlayerController
{
	GENERATED_BODY()

public:
	AHordaMando();
	virtual void BeginPlay() override;
	virtual void PlayerTick(float Dt) override;

	/** Un botón de la pantalla o su tecla. */
	void Pulsa(FName Boton);
	AHordaMundo* Mundo();

	TSet<int32> Elegidas;           // escuadras seleccionadas
	EApoyo Apoyo = EApoyo::Nada;    // apoyo pendiente de señalar
	FVector Senala = FVector::ZeroVector;
	bool bSenala = false, bCaja = false, bAyuda = true;
	FVector2D CajaA = FVector2D::ZeroVector, CajaB = FVector2D::ZeroVector;

private:
	void Camara(float Dt);
	void Raton();
	void Elige(bool bSuma);

	UPROPERTY()
	TObjectPtr<AHordaMundo> MundoVisto;

	FVector2D RatonAntes = FVector2D::ZeroVector;
	bool bBoton = false;
	double UltimoClic = -10.0;
};
