from fastapi import APIRouter
from schemas.persona import PersonaCreate, PersonaUpdate 

router = APIRouter()

@router.get('/persona/', tags=['persona'])
async def read_persona():
    return {'message': 'This is the persona endpoint'}

@router.post('/persona/', tags=['persona'])
async def create_persona(persona: PersonaCreate):
    data = {
        'id': str(persona.id),
        'name': str(persona.name),
        'description': str(persona.description), 
        'apellido': str(persona.apellido) if hasattr(persona, 'apellido') else '',
    
    } 
    #result = bd.conn.execute('INSERT INTO persona (name, description, apellido) VALUES (?, ?, ?)', 
    #                            (persona.name, persona.description, persona.apellido))
    if 1 is None:
        return {'message': 'Error creating persona'}
    else: 
        return {'message': 'Persona created', 'data': persona}

@router.put('/persona/{persona_id}', tags=['persona'])
async def update_persona(persona_id: int, persona: PersonaUpdate):
    #existing_persona = bd.conn.execute('SELECT * FROM persona WHERE id = ?', (persona_id))
    
    if 1 is None:
        return {'message': 'Persona not found'}
    
    update_data = {}
    
    if persona.name is not None:
        update_data['name'] = persona.name
    if persona.apellido is not None:
        update_data['apellido'] = persona.apellido


