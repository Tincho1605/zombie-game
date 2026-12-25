#include "Simulacion.h"

#include <algorithm>
#include <cmath>
#include <functional>
#include <queue>
#include <utility>

namespace horda
{
	namespace
	{
		constexpr float LEJOS = 1e9f, GIRO = 6.2831853f;

		// nombre, gente, precio, vida, paso, alcance, daño, cadencia, cargador, recarga, puntería, salpicadura
		const FichaTropa TROPAS[] = {
			{ "Fusileros", 4, 150, 100.f, 4.2f, 30.f, 26.f, 3.2f, 30, 2.4f, 0.80f, 0.f },
			{ "Ametralladora", 2, 220, 110.f, 3.4f, 36.f, 24.f, 8.5f, 100, 4.6f, 0.62f, 0.f },
			{ "Tirador", 2, 200, 80.f, 3.9f, 58.f, 170.f, 0.7f, 5, 3.0f, 0.96f, 0.f },
			{ "Tanque", 1, 600, 1900.f, 6.0f, 48.f, 240.f, 0.32f, 1, 0.1f, 0.98f, 5.f },
		};
		// nombre, vida, paso, daño, golpes por segundo, alcance, radio, premio
		const FichaBicho BICHOS[] = {
			{ "Infectado", 100.f, 1.9f, 16.f, 0.9f, 1.4f, 0.45f, 4 },
			{ "Infectada", 85.f, 2.0f, 14.f, 1.0f, 1.4f, 0.42f, 4 },
			{ "Corredor", 75.f, 5.6f, 13.f, 1.3f, 1.4f, 0.42f, 6 },
			{ "Bruto", 2600.f, 2.6f, 95.f, 0.6f, 2.5f, 1.10f, 45 },
		};

		float Largo(V2 a) { return std::sqrt(a.x * a.x + a.z * a.z); }
		float Dist(V2 a, V2 b) { return Largo({ a.x - b.x, a.z - b.z }); }
		float Entre(float v, float a, float b) { return std::max(a, std::min(b, v)); }
		float Gira(float de, float a, float paso)
		{
			float d = std::fmod(a - de, GIRO);
			if (d > GIRO / 2) d -= GIRO;
			if (d < -GIRO / 2) d += GIRO;
			return de + Entre(d, -paso, paso);
		}
		void Postura(EPose& p, float& t, EPose nueva)
		{
			if (p != nueva) { p = nueva; t = 0.f; }
		}
	}

	const FichaTropa& Mundo::Ficha(ETropa t) { return TROPAS[static_cast<int>(t)]; }
	const FichaBicho& Mundo::Ficha(EBicho t) { return BICHOS[static_cast<int>(t)]; }

	Mundo::Mundo(uint32_t semilla) : azar(semilla ? semilla : 1)
	{
		mando = { 0.f, 6.f };
		salida = { 0.f, 24.f };
		Construye();
		Rejilla();
		cerca.resize(N * N);
		for (int i = 0; i < 2; i++)
		{
			dinero += static_cast<float>(TROPAS[0].precio);
			Compra(ETropa::Fusileros);
		}
		Ordena({ escuadras[0].id }, { -9.f, -18.f });
		Ordena({ escuadras[1].id }, { 9.f, -18.f });
		Flujo();
		sucesos.clear();
	}

	float Mundo::Azar()
	{
		azar ^= azar << 13; azar ^= azar >> 17; azar ^= azar << 5;
		return static_cast<float>(azar % 1000003u) / 1000003.f;
	}

	int Mundo::Celda(V2 p) const
	{
		const int x = static_cast<int>(Entre((p.x + MITAD) / CELDA, 0.f, N - 1.f)), z = static_cast<int>(Entre((p.z + MITAD) / CELDA, 0.f, N - 1.f));
		return z * N + x;
	}
	V2 Mundo::Centro(int c) const { return { (c % N + 0.5f) * CELDA - MITAD, (c / N + 0.5f) * CELDA - MITAD }; }
	bool Mundo::Libre(V2 p) const { return std::fabs(p.x) < MITAD - 1.f && std::fabs(p.z) < MITAD - 1.f && !muro[Celda(p)]; }

	void Mundo::Avisa(ESuceso t, V2 a, V2 b, float fuerza, int quien, int dato)
	{
		Suceso s; s.tipo = t; s.a = a; s.b = b; s.fuerza = fuerza; s.quien = quien; s.dato = dato;
		sucesos.push_back(s);
	}

	// ---------------------------------------------------------------- escenario

	void Mundo::Pon(const char* modelo, float x, float z, int giro, float ancho, float fondo, float alto, bool choca, bool tapa, float y)
	{
		Pieza p; p.modelo = modelo; p.p = { x, z }; p.giro = giro; p.ancho = giro % 2 ? fondo : ancho; p.fondo = giro % 2 ? ancho : fondo; p.alto = alto; p.choca = choca; p.tapa = tapa; p.y = y;
		piezas.push_back(p);
	}

	void Mundo::Torre(const char* familia, float x, float z, int giro, float ancho, float fondo, int pisos)
	{
		const std::string f = familia; float y = 0.f;
		Pon((f + "_bajo").c_str(), x, z, giro, ancho, fondo, 4.f + 3.3f * pisos); y += 4.f;
		for (int i = 0; i < pisos; i++) { Pon((f + (i % 3 == 1 ? "_p2" : "_p1")).c_str(), x, z, giro, ancho, fondo, 3.3f, false, false, y); y += 3.3f; }
		Pon((f + "_techo").c_str(), x, z, giro, ancho, fondo, 2.6f, false, false, y);
	}

	void Mundo::Construye()
	{
		// la base: búnker de mando y un cerco de gaviones con cuatro puertas
		Pon("bunker", mando.x, mando.z, 0, 20.f, 17.f, 11.f);
		for (int l = 0; l < 4; l++)
			for (int i = -6; i <= 6; i++)
			{
				if (std::abs(i) <= 1) continue; // la puerta
				const float a = i * 4.1f, b = 27.f;
				if (l < 2) Pon("hesco", a, (l ? b : -b) + 4.f, l ? 2 : 0, 4.1f, 1.3f, 2.6f, true, false);
				else Pon("hesco", l == 2 ? b : -b, a + 4.f, l == 2 ? 3 : 1, 4.1f, 1.3f, 2.6f, true, false);
			}
		Pon("miltent", -17.f, 22.f, 0, 8.8f, 9.1f, 3.2f);
		Pon("cont_1", 17.f, 24.f, 1, 2.6f, 6.2f, 2.5f);
		Pon("cont_2", 17.f, 20.f, 1, 2.6f, 6.2f, 2.5f);
		Pon("watchtower", -21.f, -16.f, 0, 5.4f, 4.9f, 11.f);
		Pon("watchtower", 21.f, -16.f, 0, 5.4f, 4.9f, 11.f);

		// la ciudad: cuatro barrios separados por dos avenidas
		Torre("res", -46.f, -44.f, 0, 18.4f, 14.5f, 5);
		Torre("ofi", 48.f, -46.f, 0, 22.9f, 16.5f, 8);
		Torre("res", -74.f, -70.f, 1, 18.4f, 14.5f, 7);
		Torre("ofi", 78.f, -78.f, 1, 22.9f, 16.5f, 6);
		Torre("pan", -50.f, -92.f, 0, 28.4f, 14.5f, 6);
		Torre("pan", 48.f, -98.f, 2, 28.4f, 14.5f, 7);
		Pon("apt_a", -52.f, 48.f, 0, 25.7f, 15.1f, 18.f);
		Pon("apt_b", 54.f, 50.f, 2, 22.4f, 14.6f, 21.f);
		Pon("apt_b", -84.f, 78.f, 1, 22.4f, 14.6f, 21.f);
		Pon("apt_a", 86.f, 84.f, 3, 25.7f, 15.1f, 18.f);
		Pon("house_a", -86.f, -28.f, 1, 11.5f, 10.3f, 6.9f);
		Pon("house_b", -62.f, -18.f, 0, 9.5f, 9.3f, 4.7f);
		Pon("house_a", 72.f, -22.f, 3, 11.5f, 10.3f, 6.9f);
		Pon("house_b", 94.f, -34.f, 0, 9.5f, 9.3f, 4.7f);
		Pon("house_b", -72.f, 24.f, 2, 9.5f, 9.3f, 4.7f);
		Pon("house_a", 78.f, 26.f, 1, 11.5f, 10.3f, 6.9f);
		Pon("house_a", -40.f, 88.f, 0, 11.5f, 10.3f, 6.9f);
		Pon("house_b", 38.f, 86.f, 2, 9.5f, 9.3f, 4.7f);
		Pon("hospital", -100.f, 40.f, 0, 12.f, 17.f, 6.1f);
		Pon("gasolinera", 26.f, -66.f, 0, 12.1f, 13.3f, 5.3f, true, false);

		// calle: coches, puestos, farolas y barreras
		const char* coche[] = { "car_1", "car_2", "car_3", "car_wreck" };
		const float autos[][3] = { { -5, -50, 0 }, { 6, -74, 0 }, { -4, -96, 2 }, { 46, -6, 1 }, { 70, 8, 1 }, { 98, -4, 3 }, { -44, 9, 1 }, { -68, -4, 1 }, { -98, 8, 3 }, { 5, 58, 0 }, { -6, 80, 2 }, { 6, 102, 0 }, { -26, -66, 1 }, { 30, 62, 1 } };
		for (int i = 0; i < 14; i++) Pon(coche[(i * 7) % 4], autos[i][0], autos[i][1], static_cast<int>(autos[i][2]), 2.f, 4.5f, 1.5f, true, false);
		Pon("bus", 8.f, -36.f, 1, 2.6f, 11.1f, 3.4f);
		const char* puesto[] = { "stall_1", "stall_2", "stall_3" };
		for (int i = 0; i < 6; i++) Pon(puesto[i % 3], -32.f - (i % 3) * 5.5f, -8.f + (i / 3) * 6.f - 14.f, i / 3 * 2, 3.6f, 2.7f, 2.5f, true, false);
		for (int i = 0; i < 6; i++) { const float d = 40.f + i * 14.f; Pon("lamp", 8.5f, -d, 0, 0.5f, 0.5f, 6.4f, false, false); Pon("lamp", -8.5f, d, 2, 0.5f, 0.5f, 6.4f, false, false); Pon("lamp", d, 9.5f, 1, 0.5f, 0.5f, 6.4f, false, false); Pon("lamp", -d, -9.5f, 3, 0.5f, 0.5f, 6.4f, false, false); }
		const float palmas[][2] = { { -34, 30 }, { 36, 32 }, { -30, 60 }, { 62, 70 }, { -96, 12 }, { 104, 22 }, { -106, -50 }, { 100, -58 }, { 18, 74 }, { -18, 108 }, { -24, -106 }, { 22, -112 } };
		const char* palma[] = { "palm_1", "palm_2", "palm_3" };
		for (int i = 0; i < 12; i++) Pon(palma[i % 3], palmas[i][0], palmas[i][1], i % 4, 0.8f, 0.8f, 9.f, false, false);

		// alrededores: mesetas que cierran el horizonte, fuera de la zona de juego
		const char* mesa[] = { "mesa_1", "mesa_2", "mesa_3" };
		for (int i = 0; i < 28; i++) { const float a = GIRO * i / 28.f, r = 165.f + 22.f * static_cast<float>((i * 5) % 7) / 7.f; Pon(mesa[i % 3], std::cos(a) * r, std::sin(a) * r, i % 4, 24.f, 22.f, 11.f, false, false); }
	}

	void Mundo::Rejilla()
	{
		muro.assign(N * N, 0); flujo.assign(N * N, LEJOS);
		for (const Pieza& p : piezas)
		{
			if (!p.choca) continue;
			// una celda se corta si la pieza la pisa de verdad, no si solo la roza
			const float ex = p.ancho / 2 + 0.35f, ez = p.fondo / 2 + 0.35f;
			for (int z = 0; z < N; z++) for (int x = 0; x < N; x++)
			{
				const V2 c = Centro(z * N + x);
				if (std::fabs(c.x - p.p.x) < ex + 0.4f && std::fabs(c.z - p.p.z) < ez + 0.4f) muro[z * N + x] = std::max<uint8_t>(muro[z * N + x], p.tapa ? 2 : 1);
			}
		}
	}

	V2 Mundo::MasLibre(V2 p) const
	{
		p.x = Entre(p.x, -MITAD + 3.f, MITAD - 3.f); p.z = Entre(p.z, -MITAD + 3.f, MITAD - 3.f);
		if (Libre(p)) return p;
		V2 mejor = salida; float d = LEJOS;
		const int c = Celda(p), cx = c % N, cz = c / N;
		for (int r = 1; r < 24 && d > 1e8f; r++)
			for (int z = -r; z <= r; z++) for (int x = -r; x <= r; x++)
			{
				if (std::max(std::abs(x), std::abs(z)) != r || cx + x < 1 || cz + z < 1 || cx + x > N - 2 || cz + z > N - 2) continue;
				const int k = (cz + z) * N + cx + x;
				if (!muro[k] && Dist(Centro(k), p) < d) { d = Dist(Centro(k), p); mejor = Centro(k); }
			}
		return mejor;
	}

	bool Mundo::SeVe(V2 a, V2 b) const
	{
		const float d = Dist(a, b); const int n = static_cast<int>(d / 1.0f) + 1;
		for (int i = 1; i < n; i++) { const float k = static_cast<float>(i) / n; if (muro[Celda({ a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k })] == 2) return false; }
		return true;
	}
	bool Mundo::Paso(V2 a, V2 b) const
	{
		const float d = Dist(a, b); const int n = static_cast<int>(d / 0.6f) + 1;
		for (int i = 1; i <= n; i++) { const float k = static_cast<float>(i) / n; if (muro[Celda({ a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k })]) return false; }
		return true;
	}

	/** Distancia de cada celda al enemigo más cercano: los infectados solo tienen que bajar la cuesta. */
	void Mundo::Flujo()
	{
		std::fill(flujo.begin(), flujo.end(), LEJOS);
		using Par = std::pair<float, int>; std::priority_queue<Par, std::vector<Par>, std::greater<Par>> q;
		auto pon = [&](int c, float v) { if (v < flujo[c]) { flujo[c] = v; q.push({ v, c }); } };
		for (const Soldado& s : soldados) if (s.Vivo()) pon(Celda(s.p), 0.f);
		for (const Pieza& p : piezas) if (p.modelo == "bunker")
			for (int z = 0; z < N; z++) for (int x = 0; x < N; x++)
			{
				const V2 c = Centro(z * N + x); const int k = z * N + x;
				if (!muro[k] && std::fabs(c.x - p.p.x) < p.ancho / 2 + 2.6f && std::fabs(c.z - p.p.z) < p.fondo / 2 + 2.6f) pon(k, 6.f);
			}
		while (!q.empty())
		{
			const Par t = q.top(); q.pop(); const int c = t.second; if (t.first > flujo[c]) continue;
			const int x = c % N, z = c / N;
			for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++)
			{
				if (!a && !b) continue;
				const int X = x + b, Z = z + a; if (X < 0 || Z < 0 || X >= N || Z >= N) continue;
				const int k = Z * N + X; if (muro[k] || (a && b && (muro[z * N + X] || muro[Z * N + x]))) continue;
				pon(k, t.first + (a && b ? 2.83f : 2.f));
			}
		}
	}

	std::vector<V2> Mundo::Camino(V2 a, V2 b) const
	{
		b = MasLibre(b); if (Paso(a, b)) return { b };
		const int ini = Celda(MasLibre(a)), fin = Celda(b); std::vector<float> g(N * N, LEJOS); std::vector<int> de(N * N, -1);
		using Par = std::pair<float, int>; std::priority_queue<Par, std::vector<Par>, std::greater<Par>> q; g[ini] = 0.f; q.push({ 0.f, ini });
		while (!q.empty())
		{
			const int c = q.top().second; q.pop(); if (c == fin) break; const int x = c % N, z = c / N;
			for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
			{
				if (!i && !j) continue;
				const int X = x + j, Z = z + i; if (X < 0 || Z < 0 || X >= N || Z >= N) continue;
				const int k = Z * N + X; if (muro[k] || (i && j && (muro[z * N + X] || muro[Z * N + x]))) continue;
				const float v = g[c] + (i && j ? 1.415f : 1.f); if (v < g[k]) { g[k] = v; de[k] = c; q.push({ v + Dist(Centro(k), b) / CELDA, k }); }
			}
		}
		if (de[fin] < 0) return {};
		std::vector<V2> r; for (int c = fin; c >= 0 && c != ini; c = de[c]) r.push_back(Centro(c)); std::reverse(r.begin(), r.end()); r.back() = b;
		// se quitan las esquinas que sobran
		std::vector<V2> s; V2 o = a; size_t i = 0; while (i < r.size()) { size_t j = r.size() - 1; while (j > i && !Paso(o, r[j])) j--; s.push_back(r[j]); o = r[j]; i = j + 1; }
		return s;
	}

	// ---------------------------------------------------------------- órdenes

	int Mundo::Vivos() const { int n = 0; for (const Infectado& q : infectados) n += q.Vivo(); return n; }
	const Soldado* Mundo::BuscaSoldado(int id) const { for (const Soldado& s : soldados) if (s.id == id) return &s; return nullptr; }
	const Infectado* Mundo::BuscaInfectado(int id) const { for (const Infectado& q : infectados) if (q.id == id) return &q; return nullptr; }

	bool Mundo::Compra(ETropa t)
	{
		const FichaTropa& f = Ficha(t); int n = 0; for (const Escuadra& e : escuadras) n += e.vivos > 0;
		if (fase == EFase::Victoria || fase == EFase::Derrota || dinero < f.precio || n >= TOPE_ESCUADRAS) return false;
		dinero -= f.precio; Escuadra e; e.id = siguiente++; e.tipo = t; e.vivos = f.gente; escuadras.push_back(e);
		for (int i = 0; i < f.gente; i++)
		{
			Soldado s; s.id = siguiente++; s.escuadra = e.id; s.p = MasLibre({ salida.x + (i % 2 ? 1.2f : -1.2f) + (n % 3 - 1) * 5.f, salida.z + (i / 2) * 1.8f });
			s.destino = s.p; s.vida = f.vida; s.balas = f.cargador; s.giro = s.torreta = GIRO / 2; s.variante = s.id % 5; s.espera = Azar() * 0.4f; soldados.push_back(s);
		}
		Avisa(ESuceso::Compra, salida, V2(), 0.f, e.id, static_cast<int>(t));
		return true;
	}

	void Mundo::Ordena(const std::vector<int>& cuales, V2 donde)
	{
		const int total = static_cast<int>(cuales.size()), fila = std::max(1, static_cast<int>(std::ceil(std::sqrt(static_cast<float>(total))))); int k = 0;
		for (int id : cuales)
		{
			const V2 c = { donde.x + (k % fila - (fila - 1) / 2.f) * 7.f, donde.z + (k / fila - (fila - 1) / 2.f) * 7.f }; k++; int i = 0;
			for (Soldado& s : soldados)
			{
				if (s.escuadra != id || !s.Vivo()) continue;
				const V2 d = { c.x + (i % 2 ? 1.3f : -1.3f), c.z + (i / 2 ? 1.6f : -0.6f) }; i++;
				s.camino = Camino(s.p, d); s.destino = s.camino.empty() ? s.p : s.camino.back();
			}
		}
	}

	bool Mundo::Mortero(V2 p)
	{
		if (esperaMortero > 0.f || fase == EFase::Derrota || fase == EFase::Victoria) return false;
		esperaMortero = 18.f;
		for (int i = 0; i < 6; i++) { const float a = Azar() * GIRO, r = std::sqrt(Azar()) * 7.f; Proyectil b; b.p = { p.x + std::cos(a) * r, p.z + std::sin(a) * r }; b.falta = 1.4f + i * 0.32f; b.radio = 5.2f; b.dano = 190.f; proyectiles.push_back(b); }
		return true;
	}
	bool Mundo::Misil(V2 p)
	{
		if (esperaMisil > 0.f || fase == EFase::Derrota || fase == EFase::Victoria) return false;
		esperaMisil = 60.f; Proyectil b; b.p = p; b.falta = 2.6f; b.radio = 15.f; b.dano = 900.f; proyectiles.push_back(b);
		return true;
	}
	void Mundo::Adelanta() { if (fase == EFase::Espera && cuenta > 0.f) { dinero += std::floor(cuenta) * 3.f; cuenta = 0.f; } }

	// ---------------------------------------------------------------- oleadas

	void Mundo::PasoOleada(float dt)
	{
		if (fase == EFase::Espera)
		{
			if ((cuenta -= dt) > 0.f) return;
			oleada++; fase = EFase::Oleada; cola.clear(); const int n = 10 + oleada * 16;
			for (int i = 0; i < n; i++) { const float r = Azar(); cola.push_back(static_cast<int>(oleada > 1 && r < 0.08f + oleada * 0.03f ? EBicho::Corredor : r > 0.60f ? EBicho::Mujer : EBicho::Hombre)); }
			for (int i = 0; i < (oleada >= 3 ? oleada - 2 : 0); i++) cola.insert(cola.begin() + static_cast<int>(Azar() * cola.size()), static_cast<int>(EBicho::Bruto));
			tSale = 0.f; Avisa(ESuceso::Oleada, mando, V2(), 0.f, -1, oleada);
		}
		if (fase != EFase::Oleada) return;
		porSalir = static_cast<int>(cola.size());
		if (!cola.empty()) { if ((tSale -= dt) <= 0.f && Vivos() < TOPE_INFECTADOS) { Sale(); tSale = std::max(0.07f, 0.70f - oleada * 0.065f); } return; }
		if (Vivos()) return;
		dinero += 120.f + oleada * 30.f;
		if (oleada >= OLEADAS) { fase = EFase::Victoria; Avisa(ESuceso::Victoria, mando); return; }
		fase = EFase::Espera; cuenta = 22.f;
	}

	void Mundo::Sale()
	{
		const EBicho t = static_cast<EBicho>(cola.back()); cola.pop_back();
		// las primeras vienen por el norte; después se abren más frentes
		const int frentes = std::min(4, 1 + oleada / 2), f = static_cast<int>(Azar() * frentes); const float l = (Azar() - 0.5f) * 70.f, b = MITAD - 5.f;
		V2 p = f == 0 ? V2{ l, -b } : f == 1 ? V2{ b, l } : f == 2 ? V2{ -b, l } : V2{ l, b }; p = MasLibre(p);
		// algunos salen de debajo de la tierra, más cerca
		const bool tierra = oleada > 2 && t != EBicho::Bruto && Azar() < 0.14f; if (tierra) { const V2 c = MasLibre({ p.x * 0.62f, p.z * 0.62f }); if (flujo[Celda(c)] < 1e8f && flujo[Celda(c)] > 24.f) p = c; }
		if (flujo[Celda(p)] > 1e8f) p = MasLibre({ 0.f, -b });
		const FichaBicho& d = Ficha(t); Infectado q; q.id = siguiente++; q.tipo = t; q.p = p; q.vida = d.vida * (1.f + 0.06f * (oleada - 1)); q.paso = 0.82f + Azar() * 0.42f; q.variante = static_cast<int>(Azar() * 1000.f); q.giro = std::atan2(-p.x, -p.z);
		if (tierra) q.pose = EPose::Sale;
		infectados.push_back(q); if (t == EBicho::Bruto) Avisa(ESuceso::Ruge, p, V2(), 1.f, q.id);
	}

	// ---------------------------------------------------------------- combate

	void Mundo::Hiere(Infectado& q, float dano, V2 desde, float empuje)
	{
		if (!q.Vivo()) return;
		q.vida -= dano; const float d = std::max(0.1f, Dist(desde, q.p)), m = q.tipo == EBicho::Bruto ? 0.12f : 1.f; q.empuje.x += (q.p.x - desde.x) / d * empuje * m; q.empuje.z += (q.p.z - desde.z) / d * empuje * m;
		if (q.vida > 0.f) { if (q.tipo != EBicho::Bruto && q.pose != EPose::Sale && dano > 60.f) Postura(q.pose, q.tPose, EPose::Golpe); return; }
		q.muerto = 0.f; Postura(q.pose, q.tPose, EPose::Muere); abatidos++; dinero += Ficha(q.tipo).premio; Avisa(ESuceso::Cae, q.p, desde, dano, q.id, static_cast<int>(q.tipo));
	}

	void Mundo::HiereSoldado(Soldado& s, float dano)
	{
		if (!s.Vivo() || (s.vida -= dano) > 0.f) return;
		s.muerto = 0.f; Postura(s.pose, s.tPose, EPose::Muere); bajas++;
		for (Escuadra& e : escuadras) if (e.id == s.escuadra) { e.vivos--; Avisa(ESuceso::Muere, s.p, V2(), 0.f, s.id, static_cast<int>(e.tipo)); if (e.tipo == ETropa::Tanque) Avisa(ESuceso::Explosion, s.p, V2(), 5.f); }
	}

	void Mundo::Explota(V2 p, float radio, float dano)
	{
		Avisa(ESuceso::Explosion, p, V2(), radio);
		for (Infectado& q : infectados) { const float d = Dist(q.p, p) - Ficha(q.tipo).radio; if (q.Vivo() && d < radio) Hiere(q, dano * (1.f - 0.65f * std::max(0.f, d) / radio), p, 9.f); }
		for (Soldado& s : soldados) { const float d = Dist(s.p, p); if (s.Vivo() && d < radio) HiereSoldado(s, dano * 0.30f * (1.f - 0.65f * d / radio)); }
	}

	float Mundo::DistBase(V2 p) const { const float x = std::max(0.f, std::fabs(p.x - mando.x) - 10.f), z = std::max(0.f, std::fabs(p.z - mando.z) - 8.5f); return std::sqrt(x * x + z * z); }

	void Mundo::PasoSoldado(Soldado& s, float dt)
	{
		s.tPose += dt; if (!s.Vivo()) { s.muerto += dt; return; }
		ETropa t = ETropa::Fusileros; for (const Escuadra& e : escuadras) if (e.id == s.escuadra) { t = e.tipo; break; }
		const FichaTropa& f = Ficha(t); const bool tanque = t == ETropa::Tanque;
		// junto al puesto de mando se curan
		if (s.vida < f.vida && DistBase(s.p) < 14.f) s.vida = std::min(f.vida, s.vida + f.vida * 0.035f * dt);

		bool anda = false;
		if (!s.camino.empty())
		{
			const V2 d = s.camino.front(); const float l = Dist(d, s.p);
			if (l < (tanque ? 1.2f : 0.5f)) s.camino.erase(s.camino.begin());
			else
			{
				anda = true; const float a = std::atan2(d.x - s.p.x, d.z - s.p.z); s.giro = Gira(s.giro, a, dt * (tanque ? 1.6f : 7.f));
				float df = std::fabs(std::remainder(a - s.giro, GIRO)), v = f.paso * (tanque ? std::max(0.f, 1.f - df * 1.1f) : 1.f);
				s.dv += (v - s.dv) * std::min(1.f, dt * 5.f); const V2 n = tanque ? V2{ s.p.x + std::sin(s.giro) * s.dv * dt, s.p.z + std::cos(s.giro) * s.dv * dt } : V2{ s.p.x + std::sin(a) * s.dv * dt, s.p.z + std::cos(a) * s.dv * dt };
				if (Libre(n)) { s.p = n; s.sinVer = 0.f; }
				else if (Libre({ n.x, s.p.z })) s.p.x = n.x; else if (Libre({ s.p.x, n.z })) s.p.z = n.z;
				else if ((s.sinVer += dt) > 0.8f) { s.sinVer = 0.f; s.p = MasLibre(s.p); s.camino = Camino(s.p, s.destino); }
			}
		}
		else s.dv = 0.f;
		if (!tanque) for (const Soldado& o : soldados) if (o.id != s.id && o.Vivo()) { const float d = Dist(o.p, s.p); if (d < 0.9f && d > 0.01f) { const V2 n = { s.p.x + (s.p.x - o.p.x) / d * dt * 1.2f, s.p.z + (s.p.z - o.p.z) / d * dt * 1.2f }; if (Libre(n)) s.p = n; } }

		// a quién dispara: el más cercano a la vista; los brutos cuentan como si estuvieran más cerca
		s.espera -= dt; const Infectado* b = s.blanco >= 0 ? BuscaInfectado(s.blanco) : nullptr;
		if (!b || !b->Vivo() || Dist(b->p, s.p) > f.alcance || s.espera <= 0.f)
		{
			b = nullptr; float mejor = f.alcance; for (const Infectado& q : infectados) { if (!q.Vivo()) continue; const float d = Dist(q.p, s.p) * (q.tipo == EBicho::Bruto && (tanque || t == ETropa::Tirador) ? 0.45f : 1.f); if (d < mejor && Dist(q.p, s.p) < f.alcance && SeVe(s.p, q.p)) { mejor = d; b = &q; } }
			s.blanco = b ? b->id : -1; if (!b && s.espera <= 0.f) s.espera = 0.15f + Azar() * 0.1f;
		}
		const float mira = b ? std::atan2(b->p.x - s.p.x, b->p.z - s.p.z) : s.giro; s.torreta = Gira(s.torreta, mira, dt * (tanque ? 1.9f : 9.f)); if (b && !anda && !tanque) s.giro = Gira(s.giro, mira, dt * 9.f);
		if (s.balas <= 0) { if (s.pose != EPose::Recarga && !anda) Postura(s.pose, s.tPose, EPose::Recarga); if ((s.sinVer += dt) >= f.recarga) { s.sinVer = 0.f; s.balas = f.cargador; } if (!anda) return; }
		else if (b && s.espera <= 0.f && std::fabs(std::remainder(mira - s.torreta, GIRO)) < 0.2f)
		{
			s.espera = (anda && !tanque ? 2.2f : 1.f) / f.cadencia * (0.85f + Azar() * 0.3f); s.balas--; const V2 meta = b->p; const float d = Dist(meta, s.p);
			if (tanque) { Avisa(ESuceso::Canonazo, s.p, meta, d, s.id, 3); Proyectil c; c.p = meta; c.falta = d / 260.f; c.radio = f.salpica; c.dano = f.dano; proyectiles.push_back(c); }
			else
			{
				const bool da = Azar() < f.punteria * (1.f - 0.45f * d / f.alcance) * (anda ? 0.55f : 1.f); const V2 fin = da ? meta : V2{ meta.x + (Azar() - 0.5f) * 3.f, meta.z + (Azar() - 0.5f) * 3.f };
				Avisa(ESuceso::Disparo, s.p, fin, d, s.id, static_cast<int>(t)); if (da) for (Infectado& q : infectados) if (q.id == s.blanco) { Hiere(q, f.dano * (0.8f + Azar() * 0.4f), s.p, t == ETropa::Tirador ? 3.f : 0.5f); break; }
			}
		}
		if (anda) Postura(s.pose, s.tPose, EPose::Corre); else if (b) Postura(s.pose, s.tPose, EPose::Dispara); else Postura(s.pose, s.tPose, EPose::Quieto);
	}

	void Mundo::PasoInfectado(Infectado& q, float dt)
	{
		q.tPose += dt; q.p = [&] { const V2 n = { q.p.x + q.empuje.x * dt, q.p.z + q.empuje.z * dt }; return Libre(n) ? n : q.p; }(); const float roce = std::max(0.f, 1.f - dt * 6.f); q.empuje.x *= roce; q.empuje.z *= roce;
		if (!q.Vivo()) { q.muerto += dt; return; }
		const FichaBicho& f = Ficha(q.tipo);
		if (q.pose == EPose::Sale) { if (q.tPose > 2.5f) Postura(q.pose, q.tPose, EPose::Anda); return; }
		if (q.pose == EPose::Golpe) { if (q.tPose > 0.55f) Postura(q.pose, q.tPose, EPose::Anda); return; }

		// presa: el soldado que tenga a mano; si no, el puesto de mando
		q.espera -= dt; Soldado* s = nullptr; float d = LEJOS;
		for (Soldado& o : soldados) if (o.Vivo()) { const float r = Dist(o.p, q.p); if (r < d) { d = r; s = &o; } }
		bool tanque = false; if (s) for (const Escuadra& e : escuadras) if (e.id == s->escuadra) tanque = e.tipo == ETropa::Tanque;
		const float alcance = f.alcance + (tanque ? 2.f : 0.f), base_ = DistBase(q.p); const bool aSoldado = s && d < alcance, aBase = !aSoldado && base_ < f.alcance + 1.4f;
		if (aSoldado || aBase)
		{
			q.presa = aSoldado ? s->id : -2; const V2 m = aSoldado ? s->p : V2{ Entre(q.p.x, mando.x - 9.f, mando.x + 9.f), Entre(q.p.z, mando.z - 8.f, mando.z + 8.f) }; q.giro = Gira(q.giro, std::atan2(m.x - q.p.x, m.z - q.p.z), dt * 8.f); q.dv = 0.f;
			if (q.pose != EPose::Ataca) { Postura(q.pose, q.tPose, EPose::Ataca); q.espera = 0.35f; }
			if (q.espera <= 0.f) { q.espera = 1.f / f.ritmo; Avisa(ESuceso::Mordisco, q.p, m, f.dano, q.id, aSoldado ? 1 : 0); if (aSoldado) HiereSoldado(*s, f.dano * (tanque && q.tipo != EBicho::Bruto ? 0.35f : 1.f)); else { base = std::max(0.f, base - f.dano); if (base <= 0.f && fase != EFase::Derrota) { fase = EFase::Derrota; Avisa(ESuceso::Explosion, mando, V2(), 15.f); Avisa(ESuceso::Derrota, mando); } } }
			return;
		}

		// camino: de cerca y a la vista va derecho; si no, baja por el flujo
		V2 v; if (s && d < 14.f && Paso(q.p, s->p)) v = { (s->p.x - q.p.x) / d, (s->p.z - q.p.z) / d };
		else
		{
			const int c = Celda(q.p), x = c % N, z = c / N; int mejor = c; float m = LEJOS;
			// hay muchos caminos igual de cortos: cada uno tiene su gusto por ir recto o en diagonal, y así llegan en masa y no en fila
			const float gusto = static_cast<float>(q.variante / 7 % 5) * 0.14f - 0.06f, lado = static_cast<float>(q.variante % 9 - 4) * 0.17f;
			for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { const int X = x + b, Z = z + a; if ((!a && !b) || X < 0 || Z < 0 || X >= N || Z >= N) continue; const int k = Z * N + X; if (muro[k] || (a && b && (muro[z * N + X] || muro[Z * N + x]))) continue; if (flujo[k] >= flujo[c]) continue; const float coste = flujo[k] + (a && b ? 2.83f + gusto : 2.f); if (coste < m) { m = coste; mejor = k; } }
			V2 o = Centro(mejor); o.x += lado; o.z += lado * (q.variante % 2 ? 1.f : -1.f); if (mejor == c) o = mando; const float l = std::max(0.05f, Dist(o, q.p)); v = { (o.x - q.p.x) / l, (o.z - q.p.z) / l };
		}
		// no se pisan entre ellos
		V2 e; const int c = Celda(q.p), cx = c % N, cz = c / N;
		for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { const int X = cx + b, Z = cz + a; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; for (int i : cerca[Z * N + X]) { const Infectado& o = infectados[i]; if (o.id == q.id) continue; const float r = Ficha(o.tipo).radio + f.radio, l = Dist(o.p, q.p); if (l < r && l > 0.01f) { e.x += (q.p.x - o.p.x) / l * (r - l) / r; e.z += (q.p.z - o.p.z) / l * (r - l) / r; } } }
		v.x += e.x * 1.3f; v.z += e.z * 1.3f; const float l = std::max(0.2f, Largo(v)); q.dv += (f.paso * q.paso - q.dv) * std::min(1.f, dt * 3.f); const V2 n = { q.p.x + v.x / l * q.dv * dt, q.p.z + v.z / l * q.dv * dt };
		if (Libre(n)) q.p = n; else if (Libre({ n.x, q.p.z })) q.p.x = n.x; else if (Libre({ q.p.x, n.z })) q.p.z = n.z; else if (!Libre(q.p)) q.p = MasLibre(q.p);
		q.giro = Gira(q.giro, std::atan2(v.x, v.z), dt * 5.f); Postura(q.pose, q.tPose, q.tipo == EBicho::Corredor ? EPose::Corre : EPose::Anda);
	}

	void Mundo::Paso(float dt)
	{
		sucesos.clear(); dt = Entre(dt, 0.f, 0.1f); tiempo += dt; esperaMortero = std::max(0.f, esperaMortero - dt); esperaMisil = std::max(0.f, esperaMisil - dt);
		if (fase != EFase::Victoria && fase != EFase::Derrota) PasoOleada(dt);
		if ((tFlujo -= dt) <= 0.f) { tFlujo = 0.4f; Flujo(); }
		for (std::vector<int>& c : cerca) c.clear();
		for (size_t i = 0; i < infectados.size(); i++) if (infectados[i].Vivo()) cerca[Celda(infectados[i].p)].push_back(static_cast<int>(i));
		for (Soldado& s : soldados) PasoSoldado(s, dt);
		for (Infectado& q : infectados) PasoInfectado(q, dt);
		for (size_t i = 0; i < proyectiles.size();)
		{
			if ((proyectiles[i].falta -= dt) > 0.f) { i++; continue; }
			const Proyectil b = proyectiles[i]; proyectiles.erase(proyectiles.begin() + static_cast<long>(i)); Explota(b.p, b.radio, b.dano);
		}
		infectados.erase(std::remove_if(infectados.begin(), infectados.end(), [](const Infectado& q) { return q.muerto > 14.f; }), infectados.end());
		soldados.erase(std::remove_if(soldados.begin(), soldados.end(), [](const Soldado& s) { return s.muerto > 20.f; }), soldados.end());
		escuadras.erase(std::remove_if(escuadras.begin(), escuadras.end(), [](const Escuadra& e) { return e.vivos <= 0; }), escuadras.end());
	}
}
