# vLLM 101: Serve, size, tune, and debug open models with vLLM, with measured answers for each decision

> For AI agents: the index of this site is [/llms.txt](https://aiengineeringfromscratch.com/llms.txt). Each page listed there is also served as Markdown: append .md to its URL, or send Accept: text/markdown. Search the course at https://aiengineeringfromscratch.com/.well-known/search?q=<question>.

Canonical page: https://aiengineeringfromscratch.com/manual-vllm-101

How to install vLLM, fit a model on your GPU, tune it for your traffic, and fix it from a symptom. Measured on an NVIDIA L4 and a DGX Spark with vLLM 0.31.0. Pinned to vLLM 0.31.0.

This Markdown page lists the sections of the manual. The HTML page holds the full text on one page. Each section below is also served as Markdown at its own URL.

## Sections

- [How to read this manual](https://aiengineeringfromscratch.com/manual-vllm-101/front): This manual helps you serve, size, tune, and debug open models with vLLM, and it gives a measured answer for each decision.
- [1.1 Install vLLM and serve your first model](https://aiengineeringfromscratch.com/manual-vllm-101/install-vllm-and-serve-your-first-model): You can go from an empty machine to a streamed token from your own vLLM server with three commands and one request.
- [1.2 Check that the server is healthy](https://aiengineeringfromscratch.com/manual-vllm-101/check-that-the-server-is-healthy): Three routes and one log line tell you in a minute that the server is up, that it loaded the right model, and how much it can hold.
- [1.3 Understand what happens to your request](https://aiengineeringfromscratch.com/manual-vllm-101/understand-what-happens-to-your-request): A request spends one short phase reading the prompt and a longer phase writing the answer, and four numbers measure those two phases.
- [1.4 Set the server options every deployment needs](https://aiengineeringfromscratch.com/manual-vllm-101/set-the-server-options-every-deployment-needs): A handful of server options decide who can reach the server, what name clients send, and what the log keeps.
- [2.1 Count the memory before you pick a GPU](https://aiengineeringfromscratch.com/manual-vllm-101/count-the-memory-before-you-pick-a-gpu): The KV cache, not the weights, decides how many users fit, and you can count it from four numbers in the model config.
- [2.2 Fix out of memory at startup](https://aiengineeringfromscratch.com/manual-vllm-101/fix-out-of-memory-at-startup): One setting, the GPU memory fraction, decides most startup failures, and a shorter maximum length or a lower concurrency cap fixes most of the rest.
- [2.3 Size memory on a DGX Spark](https://aiengineeringfromscratch.com/manual-vllm-101/size-memory-on-a-dgx-spark): On unified memory the GPU and the operating system share one pool, so read free memory from the system, not only from the GPU.
- [2.4 Fit more users with an FP8 KV cache](https://aiengineeringfromscratch.com/manual-vllm-101/fit-more-users-with-an-fp8-kv-cache): An FP8 KV cache doubles the tokens that fit, and on an L4 it also changes the attention backend without a warning.
- [2.5 Fit a bigger model with FP8 weights](https://aiengineeringfromscratch.com/manual-vllm-101/fit-a-bigger-model-with-fp8-weights): FP8 weights free memory for the KV cache, and the speed change depends on what your GPU supports.
- [2.6 Serve long contexts and hybrid models](https://aiengineeringfromscratch.com/manual-vllm-101/serve-long-contexts-and-hybrid-models): A long context and a hybrid model each change how vLLM counts memory, and both can fail at startup for a reason the error hides.
- [3.1 Tune chat for many users](https://aiengineeringfromscratch.com/manual-vllm-101/tune-chat-for-many-users): For chat, the worst gap between tokens matters more than throughput, so watch P99 ITL as users grow.
- [3.2 Make repeated prompts hit the prefix cache](https://aiengineeringfromscratch.com/manual-vllm-101/make-repeated-prompts-hit-the-prefix-cache): Prefix caching is on by default, and it pays only when the shared part of the prompt comes first.
- [3.3 Keep long prompts from stalling short ones](https://aiengineeringfromscratch.com/manual-vllm-101/keep-long-prompts-from-stalling-short-ones): The batch token budget trades the first-token time against the gaps between tokens, so set it for the latency you promise.
- [3.4 Keep long sessions cheap](https://aiengineeringfromscratch.com/manual-vllm-101/keep-long-sessions-cheap): Old turns cost nothing while they stay in the cache, and offload keeps them when the GPU pool is full.
- [3.5 Return valid JSON and tool calls](https://aiengineeringfromscratch.com/manual-vllm-101/return-valid-json-and-tool-calls): Structured output makes the model produce valid JSON, at a cost you can measure on your own schema.
- [3.6 Run batch and offline jobs](https://aiengineeringfromscratch.com/manual-vllm-101/run-batch-and-offline-jobs): When nobody waits for the first token, push concurrency up until throughput stops growing.
- [3.7 Serve many fine-tunes with multi-LoRA](https://aiengineeringfromscratch.com/manual-vllm-101/serve-many-fine-tunes-with-multi-lora): One base model can serve many LoRA adapters, and the adapter count and rank set the cost.
- [3.8 Get reproducible outputs](https://aiengineeringfromscratch.com/manual-vllm-101/get-reproducible-outputs): A seed alone does not give the same output in a busy batch, and batch invariance costs speed.
- [3.9 Use vLLM as an RL rollout engine](https://aiengineeringfromscratch.com/manual-vllm-101/use-vllm-as-an-rl-rollout-engine): An RL trainer borrows the server between steps, and vLLM gives it routes to sleep, wake, and load new weights.
- [3.10 Serve reasoning models](https://aiengineeringfromscratch.com/manual-vllm-101/serve-reasoning-models): A reasoning model writes its thinking before the answer, and the reasoning parser keeps the thinking out of the answer text.
- [4.1 Speed up decode with EAGLE3](https://aiengineeringfromscratch.com/manual-vllm-101/speed-up-decode-with-eagle3): EAGLE3 pays at low concurrency, and the draft depth that pays falls as more users share each step.
- [4.2 Use n-gram speculation for copy-heavy work](https://aiengineeringfromscratch.com/manual-vllm-101/use-n-gram-speculation-for-copy-heavy-work): N-gram speculation needs no draft model and pays when the answer copies the prompt, and it turns off async scheduling.
- [4.3 Keep CUDA graphs and compile on](https://aiengineeringfromscratch.com/manual-vllm-101/keep-cuda-graphs-and-compile-on): The default compile level is the right one for most servers, and eager mode costs a few percent of decode speed.
- [4.4 Leave async scheduling on](https://aiengineeringfromscratch.com/manual-vllm-101/leave-async-scheduling-on): Async scheduling is on by default for most generate models, and a few settings turn it off without an error.
- [4.5 Change the attention backend only for a reason](https://aiengineeringfromscratch.com/manual-vllm-101/change-the-attention-backend-only-for-a-reason): vLLM picks the attention backend for your GPU, and you have two reasons to override it.
- [5.1 Benchmark your server in 15 minutes](https://aiengineeringfromscratch.com/manual-vllm-101/benchmark-your-server-in-15-minutes): One sweep over concurrency finds the point where your latency starts to grow, and four defaults change the result.
- [5.2 Watch vLLM in production](https://aiengineeringfromscratch.com/manual-vllm-101/watch-vllm-in-production): Five metrics show most problems before users report them.
- [5.3 Decide between vLLM and SGLang](https://aiengineeringfromscratch.com/manual-vllm-101/decide-between-vllm-and-sglang): With a fixed number of users, the engines tied on throughput on our machines, and the shape of the traffic decided latency.
- [6.1 Choose tensor, pipeline, or data parallelism](https://aiengineeringfromscratch.com/manual-vllm-101/choose-tensor-pipeline-or-data-parallelism): Tensor parallelism splits a model that does not fit, and data parallelism copies a model that does.
- [6.2 Serve MoE models with expert parallelism](https://aiengineeringfromscratch.com/manual-vllm-101/serve-moe-models-with-expert-parallelism): Expert parallelism spreads the experts of a MoE model across GPUs, and one GPU can still serve a small MoE model.
- [6.3 Split prefill and decode](https://aiengineeringfromscratch.com/manual-vllm-101/split-prefill-and-decode): Separate prefill and decode servers pay only when long prompts hurt the stream of other users.
- [6.4 Run vLLM on Kubernetes](https://aiengineeringfromscratch.com/manual-vllm-101/run-vllm-on-kubernetes): A layer above vLLM adds routing and scaling, and you pick it by the features you need.
- [6.5 Run vLLM on other accelerators](https://aiengineeringfromscratch.com/manual-vllm-101/run-vllm-on-other-accelerators): vLLM supports other accelerators through plugins, and each plugin follows its own release.
- [7.1 Troubleshoot by symptom](https://aiengineeringfromscratch.com/manual-vllm-101/troubleshoot-by-symptom): Most failures have a known cause that one log line or one metric shows.
- [7.2 Run vLLM in production](https://aiengineeringfromscratch.com/manual-vllm-101/run-vllm-in-production): vLLM releases every two weeks, so pin the image and plan for cold starts and upgrades.
- [8.1 Why vLLM runs three kinds of process](https://aiengineeringfromscratch.com/manual-vllm-101/why-vllm-runs-three-kinds-of-process): This page explains the API server, the engine core, and the workers, and why they are separate processes.
- [8.2 Why one token budget replaces a prefill phase](https://aiengineeringfromscratch.com/manual-vllm-101/why-one-token-budget-replaces-a-prefill-phase): This page explains the scheduler loop, decode first, and preemption by recompute.
- [8.3 How the block pool manages KV memory](https://aiengineeringfromscratch.com/manual-vllm-101/how-the-block-pool-manages-kv-memory): This page explains hash-keyed blocks, eviction, and KV groups for hybrid models.
- [8.4 How vLLM picks an attention backend](https://aiengineeringfromscratch.com/manual-vllm-101/how-vllm-picks-an-attention-backend): This page explains the selection order for each GPU class and what vLLM picks when the first choice cannot run.
- [8.5 What Model Runner V2 changed](https://aiengineeringfromscratch.com/manual-vllm-101/what-model-runner-v2-changed): This page explains the new model runner and why async scheduling needs it.
- [8.6 How compile and CUDA graphs are captured](https://aiengineeringfromscratch.com/manual-vllm-101/how-compile-and-cuda-graphs-are-captured): This page explains torch.compile, piecewise and full graphs, and the capture sizes.
- [8.7 How speculative decoding checks drafts](https://aiengineeringfromscratch.com/manual-vllm-101/how-speculative-decoding-checks-drafts): This page explains draft proposal, verification, and acceptance.
- [8.8 How KV connectors move the cache](https://aiengineeringfromscratch.com/manual-vllm-101/how-kv-connectors-move-the-cache): This page explains the connector interface and the transfer layers.
- [8.9 Where vLLM came from](https://aiengineeringfromscratch.com/manual-vllm-101/where-vllm-came-from): This page explains the Berkeley project, the V0 to V1 change, and the governance of the project.
- [R.1 Flags and defaults](https://aiengineeringfromscratch.com/manual-vllm-101/ref-flags-and-defaults): This page lists the flags the manual uses, grouped by user job, with the default at 0.31.0.
- [R.2 Metrics](https://aiengineeringfromscratch.com/manual-vllm-101/ref-metrics): This page lists the vLLM metrics the manual uses and the page that uses each one.
- [R.3 Incident index](https://aiengineeringfromscratch.com/manual-vllm-101/ref-incident-index): This page lists every issue the manual cites, with its status at 0.31.0.
- [R.4 Version pins](https://aiengineeringfromscratch.com/manual-vllm-101/ref-version-pins): This page lists the versions of vLLM, PyTorch, CUDA, and the images that our runs used.
- [R.5 Glossary](https://aiengineeringfromscratch.com/manual-vllm-101/ref-glossary): This page defines each term the manual uses, with the matching SGLang term.
- [R.6 Sources](https://aiengineeringfromscratch.com/manual-vllm-101/ref-sources): This page ranks the sources of the manual by authority.
- [R.7 Lab notes](https://aiengineeringfromscratch.com/manual-vllm-101/ref-lab-notes): This page records the hardware, the versions, the seeds, the clocks, and the full tables behind each measurement.
- [R.8 Index of figures](https://aiengineeringfromscratch.com/manual-vllm-101/ref-figure-index): Every figure of this manual, in order, by the one claim it makes.

[All manuals](https://aiengineeringfromscratch.com/manuals) | [Curriculum index](https://aiengineeringfromscratch.com/llms.txt)
