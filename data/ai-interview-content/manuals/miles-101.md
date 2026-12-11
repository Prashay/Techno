# Miles 101: Reinforcement learning on language models with Miles, from one GPU to a run you can trust

> For AI agents: the index of this site is [/llms.txt](https://aiengineeringfromscratch.com/llms.txt). Each page listed there is also served as Markdown: append .md to its URL, or send Accept: text/markdown. Search the course at https://aiengineeringfromscratch.com/.well-known/search?q=<question>.

Canonical page: https://aiengineeringfromscratch.com/manual-miles-101

How to run GRPO with Miles on one GPU, choose a model that fits, and check that the run is correct. Every measured line comes from recorded runs on a DGX Spark. Pinned to Miles radixark/miles:latest, Miles main of 2026-10-15.

This Markdown page lists the sections of the manual. The HTML page holds the full text on one page. Each section below is also served as Markdown at its own URL.

## Sections

- [How to read this manual](https://aiengineeringfromscratch.com/manual-miles-101/front): This manual gets a GRPO run going on one GPU first, then shows how to size it, check it, and fix it.
- [1.1 Run GRPO on one GPU with the radixark/miles image](https://aiengineeringfromscratch.com/manual-miles-101/run-grpo-on-one-gpu): One container, one small model, and one launcher script give you a logged GRPO step on a single GPU in about ten minutes.
- [1.2 Add a watchdog before you leave a run alone](https://aiengineeringfromscratch.com/manual-miles-101/add-a-watchdog): When the rollout engine dies, a Miles run does not fail, so a small script must stop it for you.
- [1.3 Read your first ten steps](https://aiengineeringfromscratch.com/manual-miles-101/read-your-first-ten-steps): Ten steps are enough to tell a healthy GRPO run from a broken one, if you read five numbers and not only the reward.
- [2.1 Pick a model size for one GPU](https://aiengineeringfromscratch.com/manual-miles-101/pick-a-model-size): The largest model you can train on one GPU is the one whose trainer copy and engine copy fit together.
- [2.2 Choose what to offload between phases](https://aiengineeringfromscratch.com/manual-miles-101/choose-what-to-offload): On one GPU the trainer and the engine take turns, and the offload settings decide what each side gives back.
- [2.3 Stop Ray from killing the job on unified memory](https://aiengineeringfromscratch.com/manual-miles-101/stop-ray-killing-the-job): On a GB10, the GPU allocations and the host share one memory, so a Ray memory kill there means the machine really was close to full.
- [2.4 Size the weight update](https://aiengineeringfromscratch.com/manual-miles-101/size-the-weight-update): On one GPU the weight update is a small fixed cost, so it is not the step to tune first.
- [3.1 Train math reasoning on GSM8K](https://aiengineeringfromscratch.com/manual-miles-101/train-math-on-gsm8k): GSM8K with a binary reward is the smallest recipe that shows GRPO learning, and its group size decides how much each step teaches.
- [3.2 Train with the DAPO filter](https://aiengineeringfromscratch.com/manual-miles-101/train-with-the-dapo-filter): The DAPO filter drops groups where every answer scored the same, so each step trains only on groups that teach something.
- [3.3 Train an agent with tool calls and many turns](https://aiengineeringfromscratch.com/manual-miles-101/train-an-agent): An agent rollout has many turns and tool calls, and Miles runs them through a generate function that you choose by name.
- [3.4 Train a mixture-of-experts model with routing replay](https://aiengineeringfromscratch.com/manual-miles-101/train-a-moe-model): Routing replay makes the trainer use the same experts that the engine chose, so the two sides agree on which weights each token used.
- [3.5 Write a custom reward function](https://aiengineeringfromscratch.com/manual-miles-101/write-a-custom-reward): A custom reward plugs in with one flag, and a reward with fractions needs a check on how the advantage is centered.
- [4.1 Run rollout and training at the same time](https://aiengineeringfromscratch.com/manual-miles-101/run-rollout-and-training-at-once): Async training lets rollout run during training, but on one GPU the two phases still wait for each other.
- [4.2 Handle long responses with partial rollout](https://aiengineeringfromscratch.com/manual-miles-101/handle-long-responses): Partial rollout stops the slowest answers from setting the time of every step.
- [4.3 Roll out in FP8 and train in BF16](https://aiengineeringfromscratch.com/manual-miles-101/roll-out-in-fp8): FP8 rollout makes generation cheaper and makes the trainer and the engine disagree more, so it needs a correction.
- [4.4 Lower the log probability gap with top-p and top-k](https://aiengineeringfromscratch.com/manual-miles-101/lower-the-logprob-gap): When you sample with top-p or top-k, Miles replays the sampled token set in the trainer, and the gap between the two sides gets smaller.
- [4.5 Know what deterministic inference fixes](https://aiengineeringfromscratch.com/manual-miles-101/use-deterministic-inference): Deterministic inference makes the engine repeat itself, and it does not make the engine agree with the trainer.
- [4.6 Check if your GPU can run true on-policy mode](https://aiengineeringfromscratch.com/manual-miles-101/know-the-true-on-policy-limits): True on-policy mode makes the trainer and the engine match bit for bit, but only for the models and GPUs its contract covers.
- [5.1 Read the run from its signals](https://aiengineeringfromscratch.com/manual-miles-101/read-the-run): Eight signals in the log tell you in a few minutes if a run is healthy.
- [5.2 Check the first step before you trust the run](https://aiengineeringfromscratch.com/manual-miles-101/check-the-first-step): At step 0 the trainer and the engine hold the same weights, so the first step shows if the setup is correct.
- [5.3 Repeat a run and compare](https://aiengineeringfromscratch.com/manual-miles-101/repeat-a-run): One run cannot tell an effect from noise, so a change needs a second seed before you trust it.
- [6.1 Split rollout and training across GPUs](https://aiengineeringfromscratch.com/manual-miles-101/split-rollout-and-training): On many GPUs, rollout and training can run on separate devices, and a transfer method moves the weights between them.
- [6.2 Run evaluation without stopping training](https://aiengineeringfromscratch.com/manual-miles-101/run-a-separate-eval-fleet): Evaluation on the training engines pauses rollout, and a separate fleet avoids the pause at the cost of its own GPUs.
- [6.3 Keep a long run going after a failure](https://aiengineeringfromscratch.com/manual-miles-101/survive-failures): Long runs on many machines lose engines and nodes, and Miles has fault tolerance and checkpoints for that.
- [6.4 Pick an image for your GPU](https://aiengineeringfromscratch.com/manual-miles-101/pick-an-image): The image decides which kernels your GPU can run, so pick it from your GPU generation, and pin its digest.
- [7.1 Troubleshoot by symptom](https://aiengineeringfromscratch.com/manual-miles-101/troubleshoot-by-symptom): Start from what you see, and each entry gives the likely cause, the check, and the fix.
- [7.2 Keep runs comparable](https://aiengineeringfromscratch.com/manual-miles-101/keep-runs-comparable): A run that you cannot compare with another run teaches you nothing, so record what each run used before you start it.
- [8.1 Why an RL framework owns an inference engine](https://aiengineeringfromscratch.com/manual-miles-101/why-rl-owns-an-engine): RL needs fast generation and exact probabilities from the same weights, and an engine under the trainer's control gives both.
- [8.2 The correction methods for the gap](https://aiengineeringfromscratch.com/manual-miles-101/the-correction-methods): Miles has several ways to deal with the gap between the trainer and the engine, and each one fixes a different cause.
- [8.3 Why true on-policy mode is a contract](https://aiengineeringfromscratch.com/manual-miles-101/why-true-on-policy-is-a-contract): Bit-exact agreement needs the same kernels on both sides, so true on-policy mode works only for the models and GPUs it lists.
- [8.4 Memory and weight updates on unified memory](https://aiengineeringfromscratch.com/manual-miles-101/memory-on-unified-memory): On a GB10 the CPU and the GPU share one memory, so offload moves bytes inside one pool and the weight update never leaves the chip.
- [8.5 How rollout functions plug in](https://aiengineeringfromscratch.com/manual-miles-101/how-rollout-functions-plug-in): Generate, reward, filter, and loss functions plug into Miles by an import path, so a new recipe changes code without a fork.
- [8.6 Which router to use](https://aiengineeringfromscratch.com/manual-miles-101/which-router-to-use): The router spreads rollout requests over the engines, and the choice matters once you run more than one engine or many turns.
- [8.7 Where Miles came from](https://aiengineeringfromscratch.com/manual-miles-101/where-miles-came-from): Miles started as a copy of slime in October 2025 and has grown its own features since, so read its own release notes.
- [R.1 Flags by job](https://aiengineeringfromscratch.com/manual-miles-101/ref-flags-by-job): The Miles flags this manual uses, grouped by the job they do.
- [R.2 Metrics](https://aiengineeringfromscratch.com/manual-miles-101/ref-metrics): The metrics this manual reads, with their range on our setup.
- [R.3 Lab notes](https://aiengineeringfromscratch.com/manual-miles-101/ref-lab-notes): The machine, the image, the seeds, and the thermal rule behind every measured number in this manual.
- [R.4 Sources](https://aiengineeringfromscratch.com/manual-miles-101/ref-sources): The sources of this manual, in order of authority.
- [R.5 Index of figures](https://aiengineeringfromscratch.com/manual-miles-101/ref-figure-index): Every figure of this manual, in order, by the one claim its caption makes.

[All manuals](https://aiengineeringfromscratch.com/manuals) | [Curriculum index](https://aiengineeringfromscratch.com/llms.txt)
