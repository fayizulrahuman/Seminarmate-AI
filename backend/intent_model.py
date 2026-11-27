"""Train a small voice command classifier."""
import json
from pathlib import Path
from sklearn.pipeline import make_pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
training=json.loads((Path(__file__).parent/'intents.json').read_text(encoding='utf-8'))
texts=[];labels=[]
for name,examples in training.items():
    texts.extend(examples);labels.extend([name]*len(examples))
model=make_pipeline(TfidfVectorizer(ngram_range=(1,2),sublinear_tf=True),LogisticRegression(max_iter=1000))
model.fit(texts,labels)
def predict(text):
    probs=model.predict_proba([text.lower().strip()])[0]
    index=int(probs.argmax());confidence=float(probs[index]);label=str(model.classes_[index]) if confidence>=.5 else 'unknown'
    return {'intent':label,'confidence':round(confidence,3),'commands':list(training),'message':'Sorry, I did not understand. Please try again.' if label=='unknown' else 'OK'}
