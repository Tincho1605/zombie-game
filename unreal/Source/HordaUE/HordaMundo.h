#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Simulacion.h"
#include "HordaMundo.generated.h"

class UAnimSequence;
class UDirectionalLightComponent;
class UExponentialHeightFogComponent;
class UInstancedStaticMeshComponent;
class UMaterialInstanceDynamic;
class UMaterialInterface;
class UMeshComponent;
class UPointLightComponent;
class UPostProcessComponent;
class USkeletalMeshComponent;
class USkyAtmosphereComponent;
class USkyLightComponent;
class USoundAttenuation;
class UStaticMesh;
class UStaticMeshComponent;

/** Un soldado visto desde fuera: dónde está y a qué escuadra pertenece. */
struct FFigura
{
	int32 Escuadra = 0;
	FVector Donde = FVector::ZeroVector;
	float Vida = 1.f;
	bool bTanque = false;
};

/** El cuerpo que representa a un soldado, un tanque o un infectado. */
struct FCuerpo
{
	USkeletalMeshComponent* Malla = nullptr;
	UStaticMeshComponent* Casco = nullptr;
	UStaticMeshComponent* Torre = nullptr;
	FString Modelo, Familia, Movimiento;
	bool bVisto = false;
};

/** Un efecto que nace, cambia y se apaga: humo, fogonazo, trazadora, cráter o marca. */
struct FEfecto
{
	enum class EClase : uint8 { Explosion, Fogonazo, Traza, Crater, Marca };
	EClase Clase = EClase::Explosion;
	UStaticMeshComponent* Malla = nullptr;
	UMaterialInstanceDynamic* Material = nullptr;
	FVector A = FVector::ZeroVector, B = FVector::ZeroVector;
	float Tiempo = 0.f, Vida = 1.f, Medida = 1.f, Vuelta = 0.f;
};

/** Lleva la simulación (horda::Mundo) y la enseña: escenario, figuras, efectos, luces y sonido. */
UCLASS()
class AHordaMundo : public AActor
{
	GENERATED_BODY()

public:
	AHordaMundo();
	virtual void BeginPlay() override;
	virtual void Tick(float Dt) override;

	/** Empieza una partida nueva. */
	void Empieza();
	void Compra(int32 Tropa);
	void Ordena(const TSet<int32>& Escuadras, FVector Donde);
	bool PideApoyo(bool bMisil, FVector Donde);
	void Adelanta();
	bool Acabada() const;
	TArray<FFigura> Figuras() const;
	void DelMismoTipo(int32 Escuadra, TSet<int32>& Salen) const;
	const horda::Mundo* Partida() const { return Juego.Get(); }
	/** Verdadero si los modelos ya están importados. */
	bool HayArte() const { return bArte; }

	bool bPausa = false;
	float Ritmo = 1.f;
	FString Aviso;          // último mensaje de la radio
	double AvisoHasta = 0.0;

private:
	template <class T> T* Carga(const TCHAR* Carpeta, const FString& Nombre);
	UMaterialInterface* Material(const FString& Nombre);
	UStaticMeshComponent* Pieza(UStaticMesh* Forma, UMaterialInterface* Mat, bool bSombra);
	void Viste(UMeshComponent* Malla);

	void PonEscenario();
	void PonLuces();
	void Sincroniza(float Dt);
	void Mueve(FCuerpo& C, const TCHAR* Movimiento, bool bBucle, float Paso, uint32 Azar);
	FCuerpo& Cuerpo(int32 Id, const FString& Modelo, const FString& Familia);
	void Guarda(FCuerpo& C);
	void Atiende(const horda::Suceso& S);
	void Marcas();

	FEfecto* Efecto(FEfecto::EClase Clase, FVector A, float Medida, float Vida);
	void PasoEfectos(float Dt);
	void Estalla(FVector Donde, float Radio);
	void Destella(FVector Donde, float Fuerza, float Radio);
	void Suena(const TCHAR* Nombre, int32 Tomas, FVector Donde, float Volumen, float Tono = 1.f);
	void SuenaAqui(const TCHAR* Nombre, int32 Tomas, float Volumen);
	void Avisa(const FString& Texto);

	TUniquePtr<horda::Mundo> Juego;
	TMap<int32, FCuerpo> Cuerpos;
	TMap<FString, TArray<USkeletalMeshComponent*>> Reserva;
	TArray<FEfecto> Efectos;
	TArray<FEfecto> Libres[5];
	TArray<UStaticMeshComponent*> Aros, Bombas;
	TArray<float> LuzVida;
	FRandomStream Dado;
	int32 SonidosAhora = 0, Semilla = 7;
	bool bArte = false;

	/** Todo lo cargado, para que el recolector de basura no se lo lleve. */
	UPROPERTY()
	TMap<FString, TObjectPtr<UObject>> Cargado;

	UPROPERTY()
	TArray<TObjectPtr<UPointLightComponent>> Luces;

	UPROPERTY()
	TObjectPtr<USoundAttenuation> Lejania;

	UPROPERTY()
	TObjectPtr<UDirectionalLightComponent> Sol;

	UPROPERTY()
	TObjectPtr<USkyAtmosphereComponent> Cielo;

	UPROPERTY()
	TObjectPtr<USkyLightComponent> LuzCielo;

	UPROPERTY()
	TObjectPtr<UExponentialHeightFogComponent> Niebla;

	UPROPERTY()
	TObjectPtr<UPostProcessComponent> Imagen;
};
