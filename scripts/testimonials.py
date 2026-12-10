"""Landing-page testimonials wall. Only real quotes about Iris go here.

kind: "x" (an X post), "review" (a store review) or "dm" (a private message, shown without a name).
Add new ones at the top; the wall lays them out in columns automatically.
"""
from site_parts import PLAY_STORE

TESTIMONIALS = [
    {"kind": "dm", "text": "Bro I started using this app today. It's really great. I really liked that once an application is submitted the entire stages of application filling by AI agents is shown, like it's answering application questions etc."},
    {"kind": "review", "name": "Awais A.", "source": "Google Play", "stars": 5, "text": "best ui and best app I've ever used", "url": PLAY_STORE},
    {"kind": "dm", "text": "I came across Iris and it blew my mind, because I was thinking of quitting my job to launch a product. And that product was Tinder but for jobs, LOL. It's a lovely concept."},
    {"kind": "review", "name": "Dawar D.", "source": "Google Play", "stars": 5, "text": "Superb concept and experience…", "url": PLAY_STORE},
    {"kind": "dm", "text": "Congrats on the launch, and keep going, you've built something awesome."},
    {"kind": "dm", "text": "Saw you are building tinder for jobs lol that's wild."},
]
