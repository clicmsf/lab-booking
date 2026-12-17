> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# Lab 5 peer review checklist

Keep two tabs open. Use the assigned peer's Codespace to read their project and your own Codespace to edit `REVIEW.md`. The [official exercise](https://webdev-course.tu-sofia.workers.dev/en/resources/exercises/5/) explains the expected evidence and the rules of engagement.

## Review the assigned project

1. **Check the assignment.** Confirm the peer with the lecturer. Ask for an approved substitute for any activity outside your authorization. For approved hands-on checks, use the course's disposable copy without your personal secrets or production data.
2. **Record the revision.** In the peer's Codespace, run `git rev-parse --short HEAD`. Put the result in the reviewed commit line of `REVIEW.md` in your own repository.
3. **Run two independent read-only passes.** Use Gemini for the first pass and Copilot Ask or a fresh Gemini session with the second prompt from the exercise. Save both outputs privately. Record each prompt, tool, input and output tokens or credits, and any discarded attempt.
4. **Triage the output.** Open every cited file and line. Combine duplicates and credit both passes. Use `confirmed`, `false positive`, or `unsure` for each verdict. Choose severity according to the harm shown by the evidence. A genuine false positive counts toward the four findings.
5. **Do the manual review.** Start with the tests. Trace a feature from the browser through the route and service to the database. Record what you learned about the model, MCP, authorization and three UI checklist items. Check the remaining manual rubric items with the lecturer's approved method. Mark any omitted check as pending.
6. **Finish the write-up.** Include a layering or boundary finding, an authorization finding and a UI or accessibility finding. Record the model and MCP observations. For each pass, divide confirmed by confirmed plus false positives and record unsure separately. Write “no decided findings” if the denominator is zero. Under “Confirmed issues no agent found,” record any evidenced misses or “None” after the manual pass.
7. **Hand over the evidence.** Share the draft table and usage totals for a formatting and arithmetic check. Report serious findings privately to the peer and lecturer. Publish the completed public-safe report, tell the peer where to read it, and close the disposable Codespace.

## Return to Club Events

1. Share your peer's findings about Club Events with their original IDs. Remove credentials and personal information before sharing.
2. Review the evidence and decide the verdict for each row. For each confirmed defect, check that its regression test fails on the intended assertion before the fix and passes unchanged after the fix. Record the red and green CI runs. For disputed findings, write down the code or passing test that supports your verdict.
3. After the fixed revision deploys, record the results of your course-assigned live checks on your own deployment. Fill in [DEFENSE.md](../DEFENSE.md) in your own words and rehearse using the [practice sheet](defence-practice.md).
4. In your Codespace, run `node checks/project.mjs` to include the live URL checks. Show the lab to the course assistant. When the evidence is complete, send the registered project for review through [My course](https://webdev-course.tu-sofia.workers.dev/student/).
