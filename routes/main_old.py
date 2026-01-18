from fastapi import FastAPI
from pydantic import BaseModel
from typing import List

app = FastAPI()

class Item(BaseModel):
    id: int
    name: str
    description: str = None

items_db = []

async def create_item(item: Item):
    items_db.append(item)
    return item

@app.post("/items/", response_model=Item)
async def create_item(item: Item):
    item = await create_item(item)
    return item

@app.get("/items/", response_model=List[Item])
async def read_items():
    return items_db

@app.get("/items/{item_id}", response_model=Item)
async def read_items(item_id: int):
    for item in items_db:
        if item.id == item_id:
            return item
    return {'error': 'Item nor found'}

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='127.0.0.1', port=8000)

    