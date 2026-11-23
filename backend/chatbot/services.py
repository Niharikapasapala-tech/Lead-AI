
import os

import requests
from django.conf import settings


OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


class OpenRouterError(Exception):
    """Raised when OpenRouter cannot generate a response."""


def generate_ai_response(message, conversation_history=None):
    """
    Send a user message to OpenRouter and return the AI response.
    """

    api_key = os.getenv("OPENROUTER_API_KEY")

    model = os.getenv(
        "OPENROUTER_MODEL",
        "nvidia/nemotron-3-ultra-550b-a55b:free"
    )

    if not api_key:
        raise OpenRouterError(
            "OpenRouter API key is not configured."
        )

    messages = [
        {
            "role": "system",
            "content": (
                "You are a helpful AI assistant. "
                "Provide accurate, clear and beginner-friendly answers."
            )
        }
    ]

    if conversation_history:
        messages.extend(conversation_history)

    messages.append({
        "role": "user",
        "content": message
    })

    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": 1024
    }

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "AI Chatbot"
    }

    try:
        response = requests.post(
            OPENROUTER_URL,
            headers=headers,
            json=payload,
            timeout=90
        )

        if response.status_code != 200:
            raise OpenRouterError(
                f"OpenRouter returned HTTP {response.status_code}."
            )

        result = response.json()

        choices = result.get("choices", [])

        if not choices:
            raise OpenRouterError(
                "OpenRouter returned no response choices."
            )

        ai_message = choices[0].get(
            "message", {}
        ).get("content")

        if not isinstance(ai_message, str) or not ai_message.strip():
            raise OpenRouterError(
                "OpenRouter returned an empty response."
            )

        return ai_message.strip()

    except requests.Timeout:
        raise OpenRouterError(
            "OpenRouter request timed out. Please try again."
        )

    except requests.RequestException:
        raise OpenRouterError(
            "Unable to connect to OpenRouter."
        )

    except ValueError:
        raise OpenRouterError(
            "OpenRouter returned an invalid response."
        )
