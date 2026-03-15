from fastapi import FastAPI, HTTPException, Depends, Header
from pydantic import BaseModel, validator

app = FastAPI()

class CreateUserRequest(BaseModel):
    username: str
    email: str
    age: int

    @validator("username")
    def username_must_be_alphanumeric(cls, v):
        if not v.isalnum():
            raise ValueError("Username must be alphanumeric")
        return v

    @validator("age")
    def age_must_be_positive(cls, v):
        if v < 0 or v > 150:
            raise ValueError("Age must be between 0 and 150")
        return v

def verify_token(authorization: str = Header(...)):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid token format")
    token = authorization[7:]
    if token != "valid-secret-token":
        raise HTTPException(status_code=403, detail="Forbidden")
    return token

@app.post("/users")
async def create_user(request: CreateUserRequest, token: str = Depends(verify_token)):
    if request.username == "admin":
        raise HTTPException(status_code=400, detail="Username 'admin' is reserved")
    return {"id": 1, "username": request.username, "email": request.email}

@app.get("/users/{user_id}")
async def get_user(user_id: int, token: str = Depends(verify_token)):
    if user_id <= 0:
        raise HTTPException(status_code=400, detail="Invalid user ID")
    return {"id": user_id, "username": "test_user", "email": "test@example.com"}
