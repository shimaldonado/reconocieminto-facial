from fastapi import APIRouter

# modelo = cargar_modelo_desde_alguna_parte()
# scalador = cargar_scalador_desde_alguna_parte()

app = APIRouter()


@app.post('/model', tags=['model'])
async def predecir(datos):
    prediccion = predecir.predict(datos)
    return {'message': 'Prediccion realizada', 'prediccion': prediccion} 