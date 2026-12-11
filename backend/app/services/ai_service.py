
from openai import OpenAI
from app.config import settings


def generate_connection_message(prospect):

    if not settings.OPENROUTER_API_KEY:
        raise RuntimeError("OpenRouter API key is missing.")

    client = OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=settings.OPENROUTER_API_KEY
    )

    prompt = f"""
You are an expert B2B LinkedIn networking assistant.

Generate a personalized LinkedIn connection note.

PROSPECT DETAILS:
Name: {prospect.name}
Company: {prospect.company}
Designation: {prospect.designation}
Industry: {prospect.industry}
Location: {prospect.location}
Additional Context: {prospect.context}

OBJECTIVE:
{prospect.objective}

TONE:
{prospect.tone}

RULES:
1. Write naturally and professionally.
2. Avoid generic sales pitches.
3. Never invent information.
4. Keep the message conversational.
5. No Dear Sir or Madam.
6. Return only the connection message.
7. Maximum 250 characters.
"""

    response = client.chat.completions.create(
        model=settings.OPENROUTER_MODEL,
        messages=[
            {
                "role": "system",
                "content": "Write concise, personalized B2B networking messages."
            },
            {
                "role": "user",
                "content": prompt
            }
        ],
        max_tokens=2500,
        temperature=0.7,
        extra_body={
            "reasoning": {
                "effort": "minimal"
            }
        }
    )

    message = response.choices[0].message.content

    if not message:
        raise RuntimeError(
            "AI returned no visible message. "
            f"Finish reason: {response.choices[0].finish_reason}"
        )

    message = message.strip().strip('"')

    if len(message) > 250:
        message = message[:247].rsplit(" ", 1)[0] + "..."

    return message
