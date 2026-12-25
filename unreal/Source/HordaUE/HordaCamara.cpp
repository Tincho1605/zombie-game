#include "HordaCamara.h"

#include "Camera/CameraComponent.h"

AHordaCamara::AHordaCamara()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Raiz"));
	Camara = CreateDefaultSubobject<UCameraComponent>(TEXT("Camara"));
	Camara->SetupAttachment(RootComponent);
	Camara->SetFieldOfView(42.f);
	bUseControllerRotationYaw = false;
}

void AHordaCamara::Mueve(FVector2D Cuanto, float Dt)
{
	const FRotator Plano(0.f, GiroAhora, 0.f);
	const FVector Paso = Plano.RotateVector(FVector(Cuanto.Y, Cuanto.X, 0.f)) * (Lejos * 0.95f * Dt);
	Foco += Paso;
	Foco.X = FMath::Clamp(Foco.X, -11500.0, 11500.0);
	Foco.Y = FMath::Clamp(Foco.Y, -11500.0, 11500.0);
	Foco.Z = 0.0;
}

void AHordaCamara::Sacude(FVector Donde, float Fuerza)
{
	const float Cerca = 1.f - FMath::Clamp(static_cast<float>(FVector::Dist2D(Donde, Foco)) / 9000.f, 0.f, 1.f);
	Temblor = FMath::Max(Temblor, Fuerza * Cerca);
}

void AHordaCamara::Tick(float Dt)
{
	Super::Tick(Dt);
	Reloj += Dt;
	FocoAhora = FMath::VInterpTo(FocoAhora, Foco, Dt, 9.f);
	LejosAhora = FMath::FInterpTo(LejosAhora, Lejos, Dt, 7.f);
	GiroAhora = FMath::FInterpTo(GiroAhora, Giro, Dt, 9.f);
	Temblor = FMath::FInterpTo(Temblor, 0.f, Dt, 3.2f);

	// de lejos mira más desde arriba; de cerca, más a ras de suelo
	const float Alto = FMath::Lerp(-27.f, -58.f, FMath::Clamp((LejosAhora - 900.f) / 10100.f, 0.f, 1.f));
	const FRotator Mira(Alto, GiroAhora, 0.f);
	const float Medida = Temblor * LejosAhora * 0.012f;
	const FVector Tiembla(FMath::Sin(Reloj * 61.f) * Medida, FMath::Sin(Reloj * 53.f + 1.3f) * Medida, FMath::Sin(Reloj * 47.f + 2.1f) * Medida);
	SetActorLocationAndRotation(FocoAhora + FVector(0.f, 0.f, 90.f) - Mira.Vector() * LejosAhora + Tiembla, Mira);
}
