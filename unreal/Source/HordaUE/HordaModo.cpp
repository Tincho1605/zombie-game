#include "HordaModo.h"

#include "Engine/World.h"
#include "HordaCamara.h"
#include "HordaMando.h"
#include "HordaMundo.h"
#include "HordaPantalla.h"

AHordaModo::AHordaModo()
{
	DefaultPawnClass = AHordaCamara::StaticClass();
	PlayerControllerClass = AHordaMando::StaticClass();
	HUDClass = AHordaPantalla::StaticClass();
}

void AHordaModo::StartPlay()
{
	GetWorld()->SpawnActor<AHordaMundo>(FVector::ZeroVector, FRotator::ZeroRotator);
	Super::StartPlay();
}
