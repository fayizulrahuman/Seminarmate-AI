"""Try configured free-tier or local AI services in order."""
import logging
import os
import time
import requests
from dotenv import load_dotenv
load_dotenv()
log = logging.getLogger('seminarmate.llm')
logging.basicConfig(level=logging.INFO)

def generate(prompt, system_prompt=None):
    order = [p.strip().lower() for p in os.getenv('LLM_PROVIDER_ORDER', 'ollama').split(',') if p.strip()]
    messages = [{'role': 'system', 'content': system_prompt or 'Answer in simple English.'}, {'role': 'user', 'content': prompt}]
    for provider in order:
        key = os.getenv({'gemini':'GEMINI_API_KEY','groq':'GROQ_API_KEY','openrouter':'OPENROUTER_API_KEY'}.get(provider,''), '')
        if provider != 'ollama' and not key:
            continue
        for attempt in range(3):
            try:
                if provider == 'gemini':
                    model = os.getenv('GEMINI_MODEL','gemini-2.5-flash')
                    r = requests.post(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
                        headers={'x-goog-api-key':key}, json={'systemInstruction':{'parts':[{'text':messages[0]['content']}]},'contents':[{'role':'user','parts':[{'text':prompt}]}]}, timeout=45)
                    r.raise_for_status(); answer = r.json()['candidates'][0]['content']['parts'][0]['text']
                else:
                    if provider == 'groq':
                        url='https://api.groq.com/openai/v1/chat/completions'; model=os.getenv('GROQ_MODEL','openai/gpt-oss-120b')
                    elif provider == 'openrouter':
                        url='https://openrouter.ai/api/v1/chat/completions'; model=os.getenv('OPENROUTER_MODEL','openrouter/free')
                    elif provider == 'ollama':
                        url=os.getenv('OLLAMA_URL','http://127.0.0.1:11434').rstrip('/')+'/api/chat'; model=os.getenv('OLLAMA_MODEL','llama3.2')
                    else: break
                    payload={'model':model,'messages':messages,'stream':False}
                    headers={'Authorization':f'Bearer {key}'} if provider != 'ollama' else {}
                    r=requests.post(url, json=payload, headers=headers, timeout=60)
                    r.raise_for_status(); result=r.json()
                    answer=result['message']['content'] if provider=='ollama' else result['choices'][0]['message']['content']
                if not answer.strip(): raise ValueError('Empty response')
                log.info('AI response from %s', provider)
                return answer.strip()
            except (requests.RequestException, ValueError, KeyError, IndexError) as exc:
                log.warning('%s attempt %s failed: %s', provider, attempt+1, type(exc).__name__)
                if attempt < 2: time.sleep(1.5 * (attempt+1))
    raise RuntimeError('No AI provider is available. Check your .env settings or start Ollama.')
