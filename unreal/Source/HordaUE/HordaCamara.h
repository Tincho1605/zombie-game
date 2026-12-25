#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "HordaCamara.generated.h"

class UCameraComponent;

/** Cámara de estrategia: mira a un punto del suelo desde arriba, con giro, distancia y temblor. */
UCLASS()
class AHordaCamara : public APawn
{
	GENERATED_BODY()

public:
	AHordaCamara();
	virtual void Tick(float Dt) override;

	/** Desplaza el punto de mira. X es hacia la derecha de la pantalla, Y hacia arriba (de -1 a 1). */
	void Mueve(FVector2D Cuanto, float Dt);
	void Gira(float Grados) { Giro += Grados; }
	void Acerca(float Pasos) { Lejos = FMath::Clamp(Lejos * FMath::Pow(0.86f, Pasos), 900.f, 11000.f); }
	void Centra(FVector Punto) { Foco = Punto; }
	void Sacude(FVector Donde, float Fuerza);

	FVector Foco = FVector(0.f, -600.f, 0.f);

private:
	UPROPERTY()
	TObjectPtr<UCameraComponent> Camara;

	float Giro = -90.f, Lejos = 5200.f, LejosAhora = 7000.f, GiroAhora = -90.f, Temblor = 0.f, Reloj = 0.f;
	FVector FocoAhora = FVector(0.f, -600.f, 0.f);
};
