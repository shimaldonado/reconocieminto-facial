from typing import List
from pydantic import BaseModel

class Persona(BaseModel):
    id: int
    name: str
    description: str
    apellido: str
    direccion: str

class PersonaCreate(BaseModel):
    name: str
    description: str
    apellido: str
    direccion: str

class PersonaUpdate(BaseModel):
    name: str = None
    apellido: str = None

def crearPersona(item) -> dict:
    return {
        'id': str(item.id),
        'name': str(item.name),
        'description': str(item.description), 
        'apellido': str(item.apellido) if hasattr(item, 'apellido') else '',
    }
    
def listarPersonas(items) -> List[dict]:
    return [crearPersona(item) for item in items]