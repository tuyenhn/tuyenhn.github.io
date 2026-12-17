Ok, so, there is this concept called "agents" tracing all the way back in 1948(!), where Norbert Wiener introduced the idea of feedback loops between human and machines[^wiener]. In such an environment, an **agent** should be able to sense their environment, process information and adjust behavior accordingly.

In 1959, Oliver Selfridge[^selfridge] established a conceptual structure where specialised **computational entities** have specific decision-making tasks that can be performed in parallel. Yes, ~67 years ago, someone already thought of exactly what AI agents should be and how they should function.

Other ground-breaking works surrounding the philosophy and concepts of agents continue until the 2010s.

In 2017, the famous "Attention Is All You Need"[^attention] manuscript was uploaded to arXiv, marking **a new era of natural language modelling and the birth of Large Language Models**.

Indeed, LLMs are not the agents themselves (people were not expecting agents to come from LLMs anyway!), but they provided the critical backbone to define and create agents, i.e. a "software" that can **understand natural langnauge instructions and able to adapt to changing environments**.

The output quality LLMs from the olden days (~10 years ago) depends a lot on the input prompt from the human. This led to people developing what's called **prompt engineering techniques**, which are basically sets of prompt template that you should follow if you want to get better outputs.

One such technique is called **Chain-of-Thought** (CoT) prompting[^cot], where you guide the LLM through a series of logical steps, creating a **reasoning** process. Note that this happens during **model training**, not during inference.
