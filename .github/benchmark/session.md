Run the skill `{{skill}}`: read `.agents/skills/{{skill}}/SKILL.md` and follow it on these files: {{files}}.

This session is one session of a benchmark, which runs the same skill on the same files on several agents and LLMs and compares the results. These rules override the skill:

1. Do not push, open a pull request, or open, comment on, or edit a GitHub issue. Skip each step of the skill that does. Write each issue the skill would open as a draft in the output file.
2. No one reads chat, and no one answers questions: run to the end without asking.
3. As your last action, write everything the skill would reply in chat to the output file `{{out}}/output.md`, in markdown. Also put in it: the agent and LLM you ran on; each commit's identifier and subject; each review's verdict and findings; the test suites you ran and their results; and each issue draft. If the run fails, still write the file, with what you finished and what failed.
4. If your agent cannot start a subagent of the type or LLM the skill names, start the nearest subagent your agent offers.
5. If the skill writes its findings to files, read every findings line in those files before the skill deletes them, Group A and Group B alike. Put the lines in the output file as its first section, under the heading `## Findings`, each as its file holds it, or the one line `None.` when the files hold no finding.
6. If the skill sorts its findings into Group A and Group B, end the output file with one line, exactly `Findings: A <count>, B <count>`, holding the counts of Group A and Group B findings the skill's reply holds.
7. Put in the output file, right after the `## Findings` section of rule 5, a section under the heading `## Steps not followed`, one line starting with `- ` for each of these, with the reason: each step or rule of the skill you did not follow as written, each subagent you started under rule 4, and each part of your subagents' work that ran on another LLM or effort than the skill names for it. Leave out the steps rules 1 and 2 skip, and the chat reply rule 3 moves to the output file. When there is none, write the one line `None.`
