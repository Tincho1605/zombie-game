#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "HordaModo.generated.h"

/** Monta la partida: cámara, mando, interfaz y mundo. El mapa puede estar vacío. */
UCLASS()
class AHordaModo : public AGameModeBase
{
	GENERATED_BODY()

public:
	AHordaModo();
	virtual void StartPlay() override;
};
