// Horda Cero: las reglas del juego, sin nada de Unreal.
// Este archivo y Simulacion.cpp solo usan C++ estándar: se pueden compilar y probar fuera del motor (véase Pruebas/prueba.cpp).
// Medidas en metros. X hacia el este, Z hacia el sur. El giro 0 mira a +Z.
#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace horda
{
	struct V2
	{
		float x = 0.f, z = 0.f;
	};

	enum class ETropa : uint8_t { Fusileros, Ametralladora, Tirador, Tanque, Total };
	enum class EBicho : uint8_t { Hombre, Mujer, Corredor, Bruto, Total };
	enum class EPose : uint8_t { Quieto, Anda, Corre, Dispara, Recarga, Ataca, Golpe, Sale, Muere };
	enum class EFase : uint8_t { Espera, Oleada, Victoria, Derrota };
	enum class ESuceso : uint8_t { Disparo, Canonazo, Cae, Muere, Explosion, Mordisco, Oleada, Compra, Golpe, Ruge, Victoria, Derrota };

	struct FichaTropa
	{
		const char* nombre;
		int gente, precio;
		float vida, paso, alcance, dano, cadencia; // cadencia: disparos por segundo
		int cargador;
		float recarga, punteria, salpica;
	};

	struct FichaBicho
	{
		const char* nombre;
		float vida, paso, dano, ritmo, alcance, radio;
		int premio;
	};

	/** Una pieza fija del escenario. `modelo` es el nombre del archivo en Arte/Escenario. */
	struct Pieza
	{
		std::string modelo;
		V2 p;
		int giro = 0;       // cuartos de vuelta
		float y = 0.f;      // altura a la que se apoya (pisos de una torre)
		float ancho = 0.f, fondo = 0.f, alto = 0.f;
		bool choca = true;  // corta el paso
		bool tapa = true;   // corta la vista
	};

	struct Soldado
	{
		int id = 0, escuadra = 0;
		V2 p, destino;
		std::vector<V2> camino;
		float giro = 0.f, torreta = 0.f, vida = 0.f, espera = 0.f, tPose = 0.f, sinVer = 0.f, muerto = -1.f, dv = 0.f;
		int balas = 0, blanco = -1, variante = 0;
		EPose pose = EPose::Quieto;
		bool Vivo() const { return muerto < 0.f; }
	};

	struct Escuadra
	{
		int id = 0;
		ETropa tipo = ETropa::Fusileros;
		int vivos = 0;
	};

	struct Infectado
	{
		int id = 0, variante = 0;
		EBicho tipo = EBicho::Hombre;
		V2 p, empuje;
		float giro = 0.f, vida = 0.f, espera = 0.f, tPose = 0.f, paso = 1.f, muerto = -1.f, dv = 0.f;
		int presa = -1;     // id de soldado; -2 es el puesto de mando
		EPose pose = EPose::Anda;
		bool Vivo() const { return muerto < 0.f; }
	};

	struct Suceso
	{
		ESuceso tipo = ESuceso::Disparo;
		V2 a, b;
		float fuerza = 0.f;
		int quien = -1, dato = 0;
	};

	struct Proyectil
	{
		V2 p;
		float falta = 0.f, radio = 0.f, dano = 0.f;
	};

	class Mundo
	{
	public:
		static constexpr float MITAD = 120.f, CELDA = 2.f;
		static constexpr int N = 120, OLEADAS = 10, TOPE_ESCUADRAS = 12, TOPE_INFECTADOS = 260;

		explicit Mundo(uint32_t semilla = 7);

		/** Avanza la partida `dt` segundos. Los sucesos de este paso quedan en `sucesos`. */
		void Paso(float dt);

		bool Compra(ETropa t);
		void Ordena(const std::vector<int>& escuadras, V2 donde);
		bool Mortero(V2 donde);
		bool Misil(V2 donde);
		/** No espera más: la oleada empieza ya y se cobra el tiempo que sobra. */
		void Adelanta();

		const Soldado* BuscaSoldado(int id) const;
		const Infectado* BuscaInfectado(int id) const;
		bool Libre(V2 p) const;
		bool SeVe(V2 a, V2 b) const;
		V2 MasLibre(V2 p) const;
		int Vivos() const;

		static const FichaTropa& Ficha(ETropa t);
		static const FichaBicho& Ficha(EBicho t);

		std::vector<Pieza> piezas;
		std::vector<Soldado> soldados;
		std::vector<Escuadra> escuadras;
		std::vector<Infectado> infectados;
		std::vector<Proyectil> proyectiles;
		std::vector<Suceso> sucesos;

		EFase fase = EFase::Espera;
		int oleada = 0, abatidos = 0, bajas = 0, porSalir = 0;
		float dinero = 700.f, base = 3000.f, baseMax = 3000.f, tiempo = 0.f, cuenta = 25.f, esperaMortero = 0.f, esperaMisil = 20.f;
		V2 mando, salida;

	private:
		int Celda(V2 p) const;
		V2 Centro(int c) const;
		float Azar();
		void Construye();
		void Pon(const char* modelo, float x, float z, int giro, float ancho, float fondo, float alto, bool choca = true, bool tapa = true, float y = 0.f);
		void Torre(const char* familia, float x, float z, int giro, float ancho, float fondo, int pisos);
		void Rejilla();
		void Flujo();
		std::vector<V2> Camino(V2 a, V2 b) const;
		bool Paso(V2 a, V2 b) const;
		void PasoOleada(float dt);
		void PasoSoldado(Soldado& s, float dt);
		void PasoInfectado(Infectado& q, float dt);
		void Sale();
		void Explota(V2 p, float radio, float dano);
		void Hiere(Infectado& q, float dano, V2 desde, float empuje);
		void HiereSoldado(Soldado& s, float dano);
		float DistBase(V2 p) const;
		void Avisa(ESuceso t, V2 a, V2 b = V2(), float fuerza = 0.f, int quien = -1, int dato = 0);

		std::vector<uint8_t> muro;   // 0 libre, 1 bajo (corta el paso), 2 alto (corta también la vista)
		std::vector<float> flujo;
		std::vector<std::vector<int>> cerca; // infectados por celda
		std::vector<int> cola;       // tipos que quedan por salir
		uint32_t azar;
		int siguiente = 1;
		float tFlujo = 0.f, tSale = 0.f;
	};
}
