---
title: "Agentic AI series: LLM refresher and Agentic AI cookbook"
description: Agentic AI series, part 1. This blog post is aimed towards researchers at OUCRU.

date: changed
---

# Foreword

The target audience of this blog post (or presentation) are OUCRU researchers, not all things will be as in-depth as you would find in other amazing sources, e.g. [3Blue1Brown video series on Deep Learning and LLMs](https://www.youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi).

I originally envisioned this post to be very technical. I then went through an internal dilemma between writing what I want to talk about, versus writing what people would be interested about (given the title of the talk). I ended up compromising between both, dipping a little bit into the more theoretical and philosophical side of LLM/AI, which I also strongly believe everyone should know, and also talk about more practical stuff regarding Agentic AI.

# A condensed and quick refresher on LLMs

## Bigger is better?

LLM = Large Language **Model**. At the end of the day, it is a model, and like any other model. Inputs and outputs are defined, sample input-output pairs are collected, it is trained on that data, and used to predict outputs based on inputs.

For an LLM is trained on the natural language of humans, the inputs are a series _words_ (i.e. a sentence, paragraph), and it predicts what comes after, autoregressively. For this to work as good as it is now, .... It is _large_. A usable model would typically be more than 20-billion parameters. **Hence, Large Language Model**. Propietary models that we all use are huge:

| Vendor    | Model                               | Information about parameter count                                                                   |
| --------- | ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| OpenAI    | GPT-3 (2020)                        | [175-billion](https://github.com/openai/gpt-3/blob/master/model-card.md)                            |
| OpenAI    | GPT-4 (Mar 2023)                    | ~1.8-trillion (alledgely)                                                                           |
| Google    | Gemini                              | Undisclosed                                                                                         |
| Google    | Custom Gemini for Apple Siri (2026) | ~1.2-trillion (alledgely)                                                                           |
| Anthropic | Claude Opus (Apr 2026 version)      | ~5-trillion (alledgely)                                                                             |
| Anthropic | Claude Fable 5 (Jun 2026)           | Undisclosed; estimated ~3.5-trillion                                                                |
| xAI       | Grok 4.7 (Sep 2026)                 | [2.1-trillion](https://decrypt.co/378824/xai-launches-grok-4-7)                                     |
| xAI       | Grok 5                              | 6-trillion and 10-trillion ([if you trust Elon](https://x.com/elonmusk/status/2041754402239975479)) |

LLMs are based on an architecture called [Transformers](https://research.google/blog/transformer-a-novel-neural-network-architecture-for-language-understanding/) (or a derivative), originally developed by Google scientists to improve their text translation models. They incidentally (possibly intentionally?) created a very efficient way to model the human language itself.

<!-- ## More than a chatbot

When the first AI chatbot hits the public in Nov 2022 (which uses ChatGPT-3.5 underneath) it became a global phenomenon. People were enamored with a chatbot that actually understands what you are saying, and responds with context. Again, because of the nature of the model, it succesfully mimics human intellegence by answering in natural language, autoregressively predict words that have high probabilities of following one after another.

Whether this is real intelligence or not depends on how you defines intelligence. -->

## Tokenisation and encoding

Ok, let's get the theories out of the way now. Transformers have 2 parts: **encoder** and **decoder**

The **encoder**'s job is to transform text into numbers, simple as that. Technically, it first splits text/words into **tokens**. Tokens are units of data in LLMs. It _can_ be exactly the same as a single word, but it doesn't have to.

Example: The sentence "Modelling is very fun!" is 4 words, which _can_ be 4 tokens, but it's actually better to let the model decide what each token is. The previous sentence can actually be 6: "Model" "ling" " is" " very" " fun" "!". Each of these tokens are then **encoded** into numbers.

## Keeping attention

Within the Transformers architecture exist a mechanism called **Attention**.

In short, Attention is highly efficient technique that allows tokens to have different meanings based on the context surrounding it. It does so by creating 3 **weight matrices** called: Query (Q), Key (K), and Value (V). Each set of QKV matrices holds some kind of meaning, we do not know what the meanings are! Everything is learned from the data by the model with little interpretation and explainability, the specialty of ML/AI modelling.

QKV matrices have a finite size, this is typically referred to as the **context window**. When the input text is too long, i.e. longer than the context window, **it loses attention**. Hence, in the early days of LLMs, the model outputs get worse and worse the more you talk. At current, the state-of-the-art context window size is 1-million tokens.

# Agentic AI

## The history lesson[^ibm]

_Appreciating the history and the forefathers of today's technologies_

Ok, so, there is this concept called "agents" tracing all the way back in 1948(!), where Norbert Wiener introduced the idea of feedback loops between human and machines[^wiener]. In such an environment, an **agent** should be able to sense their environment, process information and adjust behavior accordingly.

<figure class="history-demo" id="history-demo-feedback" data-demo="feedback">
<noscript>This demo needs JavaScript.</noscript>
<figcaption>A feedback loop, in the spirit of Wiener. Many times each second, the gecko senses where the mosquito is, processes the distance, and acts: it runs towards the mosquito. Close the gecko’s eyes to cut the loop. The gecko then runs to the place where it last saw the mosquito, and stays there. Move your pointer (or finger) over the box to steer the mosquito.</figcaption>
</figure>

In 1959, Oliver Selfridge[^selfridge] established a conceptual structure where specialised **computational entities** have specific decision-making tasks that can be performed in parallel. Yes, ~67 years ago, someone already thought of exactly what AI agents should be and how they should function.

<figure class="history-demo" id="history-demo-pandemonium" data-demo="pandemonium">
<noscript>This demo needs JavaScript.</noscript>
<figcaption>A small Pandemonium, after Selfridge (1959). Draw a letter: click the strokes, or click a letter. The feature demons count the lines and the angles. Each cognitive demon compares the counts with its own letter, and shouts: the better the match, the louder the shout (and the darker the tile). The decision demon picks the loudest one. All the demons work at the same time, and each one has only one small job. They count the features but do not know where the features are, so they are easy to fool.</figcaption>
</figure>

Other ground-breaking works surrounding the philosophy and concepts of agents continue until the 2010s.

In 2017, the famous "Attention Is All You Need"[^attention] manuscript was uploaded to arXiv, marking **a new era of natural language modelling and the birth of Large Language Models**.

<figure class="history-demo" id="history-demo-attention" data-demo="attention">
<noscript>This demo needs JavaScript.</noscript>
<figcaption>Self-attention, the main part of the Transformer. Each word looks at the other words of the sentence to get its meaning in context. Point at (or click) a word on the left to see where it looks: the thicker the line and the darker the word on the right, the more attention it gets. Then change the last word, and see what “it” is. The weights are made by hand for this demo; a real model learns them, and has many layers and attention heads.</figcaption>
</figure>

Indeed, LLMs are not the agents themselves (people were not expecting agents to come from LLMs anyway!), but they provided the critical backbone to define and create agents, i.e. a "software" that can **understand natural langnauge instructions and able to adapt to changing environments**.

The output quality LLMs from the olden days (~10 years ago) depends a lot on the input prompt from the human. This led to people developing what's called **prompt engineering techniques**, which are basically sets of prompt template that you should follow if you want to get better outputs.

One such technique is called **Chain-of-Thought** (CoT) prompting[^cot], where you guide the LLM through a series of logical steps, creating a **reasoning** process. Note that this happens during **model training**, not during inference.

<figure class="history-demo" id="history-demo-cot" data-demo="cot">
<noscript>This demo needs JavaScript.</noscript>
<figcaption>Standard prompting and chain-of-thought prompting, adapted from Figure 1 of Wei et al. (2022). The two prompts have the same worked example; only in the chain-of-thought prompt does its answer show the steps (marked). The model outputs are scripted for this demo; they follow the pattern in the paper.</figcaption>
</figure>
<script src="history-demos.js" defer></script>

Alright, that's all you need to know for the next section

## Ok, what are AI agents?

To "run" AI agents, you need a few things. There are 2 required components: The LLM itself, and a **harness**

A harness is the software architecture surrounding the LLM, encapsulating it in a space or environment that it can work it. It typically contains:

- Guardrails
- Tools
- System prompt
- Memory system
  ...

---

[^ibm]: https://www.ibm.com/think/topics/evolution-of-ai-agents

[^wiener]: Wiener, Norbert, and John von Neumann. "Cybernetics or Control and Communication in the Animal and the Machine." Physics Today 2.5 (1949): 33-34.

[^selfridge]: Selfridge, Oliver G. "Pandemonium: A paradigm for learning." Neurocomputing: foundations of research. 1988. 115-122.

[^attention]: Vaswani, Ashish, et al. "Attention is all you need." Advances in neural information processing systems 30 (2017).

[^cot]: Wei, Jason, et al. "Chain-of-thought prompting elicits reasoning in large language models." Advances in neural information processing systems 35 (2022): 24824-24837.
