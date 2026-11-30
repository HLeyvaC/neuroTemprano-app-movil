# SIM-1.0

Esta es una simulacion exclusivamente demostrativa. Sus reglas y cortes son arbitrarios, no derivan del entrenamiento ni de resultados de validacion de la tesis y no representan criterios clinicos.

## Reglas tecnicas

- Informacion requerida: edad gestacional, peso al nacer y Apgar a los cinco minutos.
- Menos de 32 semanas suma dos unidades arbitrarias.
- Peso menor de 1500 g suma dos unidades arbitrarias.
- Apgar a los cinco minutos menor de 7 suma una unidad arbitraria.
- Cada antecedente neonatal documentado como `yes` suma una unidad arbitraria.
- `no`, `unknown` y `null` no suman unidades; nunca se interpretan como ausencia cuando falta informacion.
- Resultado: 0-1 bajo, 2-3 moderado, 4 o mas elevado.

Bayley y GMFCS no participan en estas reglas. Solo se conservan si fueron documentados. El resultado no incluye probabilidad clinica, diagnostico, recomendacion terapeutica ni metricas de rendimiento.
