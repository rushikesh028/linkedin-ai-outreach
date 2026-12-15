
from openai import OpenAI
from app.config import settings


SERVICE_PROFILE = """
Company: Sigmaflux Growth Labs

Our services:

1. Website Development:
   Business websites, website redesign and enquiry-focused websites.

2. SEO:
   Search engine optimization and improving organic search visibility.

3. Google Ads:
   Paid advertising and targeted search campaigns.

4. Digital Marketing:
   Online marketing strategies and campaign management.

5. B2B Lead Generation:
   Finding relevant business prospects and generating qualified enquiries.

6. Process Automation:
   Automating repetitive business workflows and reducing manual work.
"""


def generate_connection_message(prospect):

    if not settings.OPENROUTER_API_KEY:
        raise RuntimeError("OpenRouter API key is missing.")

    client = OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=settings.OPENROUTER_API_KEY
    )

    first_name = prospect.name.strip().split()[0]

    prompt = f"""
You are an expert B2B sales copywriter working for Sigmaflux Growth Labs.

Your task is to write a personalized LinkedIn connection note
that introduces a relevant Sigmaflux service to the prospect.

COMPANY SERVICES:
{SERVICE_PROFILE}

PROSPECT INFORMATION:
Name: {prospect.name}
Company: {prospect.company}
Designation: {prospect.designation}
Industry: {prospect.industry}
Location: {prospect.location}
Additional Context: {prospect.context}

PRIMARY OBJECTIVE:
Create a personalized, business-focused pitch that makes the
prospect interested in exploring one relevant Sigmaflux service.

CUSTOM OBJECTIVE:
{prospect.objective}

MESSAGE STRUCTURE:

1. Start naturally with "Hi {first_name},".
2. Personalize the message using their company, industry,
   designation or verified additional context.
3. Introduce ONE most relevant Sigmaflux service.
4. Explain its potential business value in simple language.
5. End with a soft invitation to connect or discuss.

SERVICE SELECTION RULES:

- Manufacturing and industrial businesses:
  Consider B2B lead generation, SEO, Google Ads or websites.
- Businesses with poor or outdated online presence mentioned
  in the context:
  Consider website development.
- Businesses seeking better search visibility:
  Consider SEO.
- Businesses looking for targeted enquiries:
  Consider B2B lead generation or Google Ads.
- Businesses with repetitive manual workflows:
  Consider process automation.

WRITING RULES:

- Maximum 250 characters, including spaces.
- Make every message specific to the prospect.
- Sound like a real business development professional.
- Make the service offering clear.
- Be confident, conversational and professional.
- Do not sound like a generic networking message.
- Do not list all company services.
- Avoid unnecessary compliments and exaggerated claims.
- Never invent company information, business problems,
  results, statistics or previous interactions.
- Do not pretend you have audited their website or business.
- Do not use aggressive sales language.
- Avoid generic openings like "Hope you are doing well".
- Never use "Dear Sir" or "Dear Madam".
- Return only the final LinkedIn connection message.

IMPORTANT:
This is a business service pitch, not just a networking message.
The prospect should understand what Sigmaflux offers and why
it may be relevant to their company.
"""

    response = client.chat.completions.create(
        model=settings.OPENROUTER_MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "You write highly personalized, concise B2B "
                    "service pitches for LinkedIn connection notes. "
                    "Prioritize relevance, clarity and natural language."
                )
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
