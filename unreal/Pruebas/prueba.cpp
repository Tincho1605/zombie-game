// Comprueba las reglas del juego sin abrir Unreal.
//   g++ -std=c++20 -O2 -Wall -Wextra -I ../Source/HordaUE prueba.cpp ../Source/HordaUE/Simulacion.cpp -o prueba && ./prueba
#include "Simulacion.h"

#include <chrono>
#include <cmath>
#include <cstdio>
#include <map>

using namespace horda;

static int mal = 0;
static void ok(const char* que, bool v, const std::string& x = "") { if (!v) mal++; std::printf("%s %s%s%s\n", v ? "ok   " : "FALLO", que, x.empty() ? "" : " · ", x.c_str()); }
static float dist(V2 a, V2 b) { return std::hypot(a.x - b.x, a.z - b.z); }

/** Un jugador sencillo: compra lo que puede, reparte la tropa en las puertas por donde vienen y usa el apoyo. */
struct Partida { bool gana = false, roto = false; int oleada = 0, bajas = 0, abatidos = 0, max = 0, dentro = 0, plantados = 0; float t = 0, base = 0, msPaso = 0; };
static Partida juega(uint32_t semilla, bool bot, float tope)
{
	Mundo m(semilla); Partida r; std::map<int, std::pair<V2, float>> quieto; float piensa = 0; double ms = 0; int pasos = 0;
	while (m.tiempo < tope && m.fase != EFase::Victoria && m.fase != EFase::Derrota)
	{
		const auto a = std::chrono::steady_clock::now(); m.Paso(1.f / 30.f); ms += std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - a).count(); pasos++;
		r.max = std::max(r.max, m.Vivos());
		for (const Soldado& s : m.soldados) if (!std::isfinite(s.p.x + s.p.z + s.giro + s.vida) || std::fabs(s.p.x) > 121 || std::fabs(s.p.z) > 121) r.roto = true; else if (s.Vivo() && !m.Libre(s.p)) r.dentro++;
		for (const Infectado& q : m.infectados)
		{
			if (!std::isfinite(q.p.x + q.p.z + q.giro + q.vida)) r.roto = true;
			if (!q.Vivo()) continue;
			if (!m.Libre(q.p)) r.dentro++;
			auto& k = quieto[q.id]; if (dist(k.first, q.p) > 1.f || q.pose == EPose::Ataca) k = { q.p, 0.f }; else if ((k.second += 1.f / 30.f) > 20.f) { r.plantados++; k.second = -1e6f; }
		}
		if (!bot || (piensa -= 1.f / 30.f) > 0) continue;
		piensa = 1.f; int tanques = 0; for (const Escuadra& e : m.escuadras) tanques += e.tipo == ETropa::Tanque;
		if (m.oleada >= 3 && tanques < 2) m.Compra(ETropa::Tanque); else m.Compra(m.escuadras.size() % 3 == 2 ? ETropa::Tirador : m.escuadras.size() % 2 ? ETropa::Ametralladora : ETropa::Fusileros);
		const V2 puerta[] = { { 0, -19 }, { 21, 4 }, { -21, 4 }, { 0, 27 } }; const int frentes = std::min(4, 1 + m.oleada / 2); int i = 0;
		for (const Escuadra& e : m.escuadras) { const V2 d = puerta[i++ % frentes]; for (const Soldado& s : m.soldados) if (s.escuadra == e.id && s.Vivo()) { if (dist(s.destino, d) > 9.f) m.Ordena({ e.id }, { d.x + (i % 3 - 1) * 3.f, d.z }); break; } }
		V2 g; int n = 0; for (const Infectado& q : m.infectados) if (q.Vivo()) { int c = 0; for (const Infectado& o : m.infectados) c += o.Vivo() && dist(o.p, q.p) < 7.f; if (c > n) { n = c; g = q.p; } }
		bool cerca = false; for (const Soldado& s : m.soldados) cerca |= s.Vivo() && dist(s.p, g) < 16.f;
		if (n > 6 && !cerca) m.Mortero(g);
		if (n > 14 && !cerca) m.Misil(g);
	}
	r.gana = m.fase == EFase::Victoria; r.oleada = m.oleada; r.bajas = m.bajas; r.abatidos = m.abatidos; r.t = m.tiempo; r.base = m.base; r.msPaso = static_cast<float>(ms / std::max(1, pasos)); return r;
}

int main()
{
	{
		Mundo m; int choque = 0; for (const Soldado& s : m.soldados) choque += !m.Libre(s.p);
		ok("empieza con dos escuadras de fusileros en suelo libre", m.escuadras.size() == 2 && m.soldados.size() == 8 && !choque);
		for (int i = 0; i < 600; i++) m.Paso(1.f / 30.f);
		float lejos = 0; for (const Soldado& s : m.soldados) lejos = std::max(lejos, dist(s.p, s.destino)); ok("llegan a su puesto", lejos < 1.6f, std::to_string(lejos));
		m.Ordena({ m.escuadras[0].id, m.escuadras[1].id }, { -90, -100 }); for (int i = 0; i < 1800; i++) m.Paso(1.f / 30.f);
		float d = 1e9f; for (const Soldado& s : m.soldados) if (s.Vivo()) d = std::min(d, dist(s.p, { -90, -100 })); ok("cruzan la ciudad rodeando edificios", d < 9.f, std::to_string(d));
	}
	{
		Mundo m; const float d = m.dinero; const bool si = m.Compra(ETropa::Tanque), no = m.Compra(ETropa::Tanque); ok("comprar descuenta y no fía", si && !no && std::fabs(d - 600.f - m.dinero) < 0.1f);
		ok("el mortero recarga antes de repetir", m.Mortero({ 0, -60 }) && !m.Mortero({ 0, -60 })); int n = 0; for (int i = 0; i < 150; i++) { m.Paso(1.f / 30.f); for (const Suceso& s : m.sucesos) n += s.tipo == ESuceso::Explosion; } ok("caen los seis proyectiles", n == 6, std::to_string(n));
	}
	{ const Partida r = juega(3, false, 900.f); ok("sin hacer nada se pierde", !r.gana && r.t < 900.f, "oleada " + std::to_string(r.oleada) + ", " + std::to_string(static_cast<int>(r.t)) + " s"); }
	int ganadas = 0;
	for (uint32_t s = 1; s <= 6; s++)
	{
		const Partida r = juega(s * 17, true, 1500.f); ganadas += r.gana; char b[256];
		std::snprintf(b, sizeof b, "%s en %d s, oleada %d, %d abatidos, %d bajas, base %d, máximo %d a la vez, %.2f ms por paso", r.gana ? "gana" : "pierde", static_cast<int>(r.t), r.oleada, r.abatidos, r.bajas, static_cast<int>(r.base), r.max, r.msPaso);
		ok("partida entera sin valores rotos, nadie dentro de un muro ni plantado", !r.roto && !r.dentro && !r.plantados && r.t < 1500.f, std::string(b) + (r.dentro ? ", dentro " + std::to_string(r.dentro) : "") + (r.plantados ? ", plantados " + std::to_string(r.plantados) : ""));
	}
	ok("jugando bien se puede ganar, pero no siempre está regalado", ganadas >= 3, std::to_string(ganadas) + " de 6");
	std::printf(mal ? "%d FALLOS\n" : "todo bien\n", mal); return mal ? 1 : 0;
}
