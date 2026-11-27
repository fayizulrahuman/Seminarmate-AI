"""Give simple, supportive speaking feedback."""
import re
from collections import Counter
FILLERS=['um','uh','like','you know','basically','actually']
STOP=set('the a an and or to of in on for with is are was were this that it i we you our your from as by be have has will can'.split())
def analyze(transcript,seconds,script='',pauses=None):
    words=re.findall(r"\b[\w']+\b",transcript.lower())
    duration=max(float(seconds),1)
    wpm=round(len(words)*60/duration)
    fillers={f:len(re.findall(r'(?<!\w)'+re.escape(f)+r'(?!\w)',transcript.lower())) for f in FILLERS}
    keys=[w for w,_ in Counter(w for w in re.findall(r'[a-z]+',script.lower()) if len(w)>3 and w not in STOP).most_common(15)]
    covered=round(100*sum(w in set(words) for w in keys)/len(keys)) if keys else 0
    pause_count=len([p for p in (pauses or []) if float(p)>=2])
    pace=max(0,100-min(abs(wpm-130)*0.8,100))
    score=round(max(0,min(100,pace*.4+covered*.45+max(0,100-sum(fillers.values())*12)*.15)))
    tips=[]
    tips.append('Try to speak a little slower.' if wpm>150 else 'Try to speak a little faster.' if wpm<110 else 'Your speaking speed is good.')
    tips.append('Try to use fewer filler words.' if sum(fillers.values()) else 'Good job avoiding filler words.')
    tips.append('Explain more key points from your slide.' if covered<70 else 'You covered many key points. Well done!')
    return {'wpm':wpm,'fillers':fillers,'filler_total':sum(fillers.values()),'long_pauses':pause_count,'coverage':covered,'confidence_score':score,'tips':tips,'next_step':tips[0], 'note':'This is a practice estimate, not a measure of your real confidence.'}
