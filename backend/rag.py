"""Ephemeral Chroma search rebuilt from slides stored in PostgreSQL.
No Render disk persistence is required for the vector index.
"""
import re
import hashlib
import uuid
import chromadb
from chromadb.api.types import EmbeddingFunction, Documents, Embeddings

class HashEmbedding(EmbeddingFunction):
    def __call__(self, input: Documents) -> Embeddings:
        vectors=[]
        for text in input:
            vec=[0.0]*384
            for word in re.findall(r'[a-z0-9]+',text.lower()):
                digest=hashlib.sha256(word.encode()).digest()
                i=int.from_bytes(digest[:4],'big')%384
                vec[i]+=1 if digest[4]%2 else -1
            norm=sum(v*v for v in vec)**.5 or 1
            vectors.append([v/norm for v in vec])
        return vectors

def search(slides, query, n=5):
    valid=[s for s in slides if s.get('text','').strip()]
    if not valid:return ''
    client=chromadb.EphemeralClient()
    collection=client.create_collection('presentation_'+uuid.uuid4().hex, embedding_function=HashEmbedding())
    collection.add(ids=[str(s['number']) for s in valid],documents=[s['text'][:18000] for s in valid],metadatas=[{'slide':s['number']} for s in valid])
    result=collection.query(query_texts=[query],n_results=min(n,len(valid)))
    return '\n\n'.join(f"Slide {m['slide']}: {d}" for d,m in zip(result['documents'][0],result['metadatas'][0]))
