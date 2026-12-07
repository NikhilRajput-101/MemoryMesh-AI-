
import os
import time
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL")

print("Starting Gemini test...", flush=True)
print("API key loaded:", bool(api_key), flush=True)
print("Selected model:", model, flush=True)

try:
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            timeout=30000,
            retry_options=types.HttpRetryOptions(
                attempts=1
            )
        )
    )

    print("Sending request to Gemini...", flush=True)

    start = time.time()

    response = client.models.generate_content(
        model=model,
        contents="Reply with only: MemoryMesh connected",
        config=types.GenerateContentConfig(
            max_output_tokens=100
        )
    )

    print("Response:", response.text)
    print("Time taken:", round(time.time() - start, 2))
    print("SUCCESS: Gemini is working!")

except Exception as error:
    print("ERROR TYPE:", type(error).__name__)
    print("ERROR DETAILS:", str(error))
