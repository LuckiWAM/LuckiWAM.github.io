const campusCatalog=[
 [
  "gpa",
  "GPA Calculator",
  "Combine course credits and grades on a 4.0 scale.",
  "College",
  "Enter one class, credit count and letter grade per row. Add prior credits and GPA for a cumulative estimate. A three-credit A and a one-credit B average to 3.75. Check the grade scale against your school."
 ],
 [
  "weighted",
  "Weighted Grades",
  "See your current grade and each category’s contribution.",
  "College",
  "Enter each graded category with its percentage weight and score. Leave out ungraded categories. Check the remaining weight before projecting a final. An 80% on work worth 30% of the course contributes 24 percentage points."
 ],
 [
  "target",
  "Final Exam Planner",
  "Find the exam score needed for your course goal.",
  "College",
  "Enter your current average on completed work and the weight of the remaining exam. Review the score table for alternative outcomes. An 85 average and a 20% final require a 60 on that exam to finish with 80."
 ],
 [
  "classes",
  "Class Schedule",
  "Build a recurring calendar and spot double bookings.",
  "College",
  "Choose the semester dates. Add weekday, start, finish, class and room for each weekly meeting. Inspect warnings before importing the ICS file. List Monday and Wednesday lectures on separate rows. Times follow your local calendar."
 ],
 [
  "revision",
  "Revision Planner",
  "Allocate study sessions by priority and exam date.",
  "College",
  "Choose the first study date, daily capacity and session length. Enter topics with a deadline and priority from 1 to 5. Save the generated study calendar. Give a difficult topic a weight of 4 and an easier topic 2. Sessions stop before each exam."
 ],
 [
  "deadlines",
  "Assignment Tracker",
  "Track deadlines, completion and overdue work locally.",
  "College",
  "Add assignments with dates and courses. Toggle completed work, remove entries or export open tasks to a calendar. Track a Friday essay and a Monday problem set without creating an account."
 ],
 [
  "teams",
  "Team Builder",
  "Balance group sizes and distribute experience levels.",
  "College",
  "Enter one name per line and optionally give each person a skill rating. Select the number of groups and build teams. Split 17 students into four groups with sizes differing by at most one."
 ],
 [
  "meetings",
  "Meeting Finder",
  "Find times when the entire group is available.",
  "College",
  "Give each person one or more windows on the same day in the same time zone. Choose a meeting length and find shared windows. If Sam is free 10–12 and Jo is free 11–13, a one-hour session fits at 11."
 ],
 [
  "expenses",
  "Expense Splitter",
  "Settle shared expenses with a list of repayments.",
  "College",
  "List everyone and how much they paid, including those who paid zero. The combined bill is split equally to the nearest cent. If one roommate paid 60 and two paid nothing, each roommate owes 20."
 ],
 [
  "cornell",
  "Cornell Notes",
  "Make a printable cue, notes and summary sheet.",
  "College",
  "Give the lecture a title, add a cue and explanation on each line, and write a short recap. Save the note sheet as a PDF. Turn lecture questions into a note sheet for later self-testing."
 ],
 [
  "cite",
  "Citation Builder",
  "Create formatted references and export citation data.",
  "Writing",
  "Choose a source type, enter publication details and select a citation style. Check the reference and save the structured metadata. Enter a journal article and DOI to produce an APA reference. Verify capitalization and missing details against the original."
 ],
 [
  "bib",
  "Bibliography Converter",
  "Move references between BibTeX, RIS and CSL JSON.",
  "Writing",
  "Paste a bibliography, choose the input format and export it for a different reference manager. Review the parsed titles. Convert a BibTeX collection to RIS for a collaborator. Some formats omit specialized fields."
 ],
 [
  "reference",
  "Source Organizer",
  "Build a searchable reading list with tags and notes.",
  "Writing",
  "Save a title, link and notes for each source. Filter the reading list and export selected references as CSV. Mark two papers with the same project tag to find them again during revision."
 ],
 [
  "readability",
  "Readability Report",
  "Estimate English reading difficulty and flag long sentences.",
  "Writing",
  "Paste English prose. Review reading ease, estimated grade level and the longest sentences. Syllable counts are approximate. Compare a draft with a shorter version to see which sentences to simplify."
 ],
 [
  "summary",
  "Key Sentences",
  "Pull representative sentences from long notes.",
  "Writing",
  "Paste a passage and select how many sentences to keep. The tool ranks recurring terms and returns original sentences in reading order. Extract six lines from lecture notes and check them against the full text before using them."
 ],
 [
  "phrases",
  "Phrase Finder",
  "Find repeated groups of words in a draft.",
  "Writing",
  "Choose a phrase length and minimum frequency. Review repeated sequences and the sentences where they first occur. Look for overused three-word phrases in a personal statement."
 ],
 [
  "speech",
  "Speech Pacer",
  "Time a presentation and pace a scrolling script.",
  "Writing",
  "Paste your script, set a speaking speed and check the estimated duration. Start, pause or restart the scrolling rehearsal. At 120 words per minute a 600-word talk takes about five minutes."
 ],
 [
  "cloze",
  "Cloze Card Maker",
  "Turn marked passages into fill-in-the-blank flashcards.",
  "Writing",
  "Put square brackets around answers. Review the generated questions and send them to Study Center or export TSV. The sentence Earth orbits the [Sun] becomes one recall question."
 ],
 [
  "calculate",
  "Scientific Calculator",
  "Evaluate expressions with a reusable calculation history.",
  "Math",
  "Enter an expression with parentheses and explicit multiplication. Angles use radians. Choose a previous entry to edit it. Evaluate sqrt(81) + 2^3 to get 17."
 ],
 [
  "plot",
  "Graphing Calculator",
  "Plot up to three functions and inspect sampled values.",
  "Math",
  "Enter one function of x per line and set axis limits. Drag across the graph to read values. Download the graph or sample data. Plot sin(x) and cos(x) on the same axes to compare their peaks."
 ],
 [
  "differentiate",
  "Derivative Lab",
  "Find symbolic derivatives and a tangent line.",
  "Math",
  "Enter a smooth function of x and the point to evaluate. Inspect both derivatives and the tangent equation. For x^3 at x = 2, the first derivative is 12 and the tangent is y = 12x − 16."
 ],
 [
  "integrate",
  "Integral Explorer",
  "Estimate a definite integral and compare refinements.",
  "Math",
  "Enter a continuous function and bounds. Compare two composite Simpson estimates and inspect the refinement history. The integral of x^2 from 0 to 3 is 9. Avoid singularities and check convergence."
 ],
 [
  "roots",
  "Root Finder",
  "Trace a bracketed root using bisection.",
  "Math",
  "Enter a continuous function with opposite signs at the two endpoints. Set the desired tolerance and inspect each interval. Solve x^2 − 2 on the interval 1 to 2 to approximate the square root of two."
 ],
 [
  "systems",
  "Linear System Solver",
  "Solve simultaneous equations with row operations.",
  "Math",
  "Enter one augmented matrix row per equation. Put the right-hand side last. Review the reduction steps and solution classification. The rows 1 1 5 and 2 -1 1 represent x + y = 5 and 2x − y = 1."
 ],
 [
  "matrix",
  "Matrix Workbench",
  "Multiply matrices, transpose or compute an inverse.",
  "Math",
  "Enter one row per line and choose an operation. For multiplication supply a compatible second matrix. Save the result as CSV. Invert a square matrix, then multiply it by the original to check the identity."
 ],
 [
  "triangle",
  "Triangle Solver",
  "Solve a triangle from its sides and draw it to scale.",
  "Math",
  "Enter three positive side lengths in the same units. Check the angles, area and perimeter, then save the diagram. Sides 3, 4 and 5 form a right triangle with area 6."
 ],
 [
  "vectors",
  "Vector Lab",
  "Compare vectors, angles, projections and cross products.",
  "Math",
  "Enter two nonzero two- or three-dimensional vectors with matching dimensions. Check the dot product and projection. Compare two perpendicular unit vectors to get an angle of 90 degrees."
 ],
 [
  "units",
  "Unit Converter",
  "Convert physical quantities with dimensional checks.",
  "Math",
  "Enter a value and compatible units. Use compound units for rates and powers for area or volume. Convert 72 km/h to m/s for a result of 20."
 ],
 [
  "stats",
  "Statistics Explorer",
  "Get quartiles, sample spread and a histogram.",
  "Data",
  "Paste a numeric sample separated by commas or whitespace. Review the distribution and save the histogram and statistics. Compare median and mean for a sample with one unusually high observation."
 ],
 [
  "regression",
  "Regression Lab",
  "Fit a line and plot residuals for paired observations.",
  "Data",
  "Enter one x and y pair per row. Inspect slope, intercept, fit and residuals. Optionally evaluate the fitted line at a new x. Fit study time to practice scores. A fitted trend alone does not establish causation."
 ],
 [
  "ttest",
  "Welch’s t-test",
  "Compare independent means with a confidence interval.",
  "Data",
  "Paste two independent samples. The tool uses a two-sided Welch test and reports the estimated mean difference and 95% interval. Compare two groups with different sample sizes. Check independence and distribution assumptions first."
 ],
 [
  "chisq",
  "Chi-square Test",
  "Check association in a contingency table.",
  "Data",
  "Enter counts with no labels, one category per row and outcome per column. Review expected counts and small-cell warnings. Compare survey choices across three class years. Use counts rather than percentages."
 ],
 [
  "distribution",
  "Probability Lab",
  "Calculate normal intervals or binomial probabilities.",
  "Data",
  "Choose a distribution and enter its parameters and bounds. The binomial interval includes both endpoint counts. For ten fair coin flips, find the probability of exactly five heads."
 ],
 [
  "pivot",
  "Pivot Table",
  "Summarize a CSV by two categories and a measure.",
  "Data",
  "Choose the row and column fields, then select count, sum or mean. Download the cross-tab as CSV. Group sales by store and quarter to compare totals."
 ],
 [
  "sql",
  "SQL Playground",
  "Run local SQLite queries on a CSV or sample table.",
  "Data",
  "Import CSV or use the example. Write one SELECT or WITH query against the table named data. Review the columns and export matched rows. Group scores by course and filter the averages. The disposable database stays in a browser worker."
 ],
 [
  "slides",
  "Slides to Notes",
  "Extract slide text and speaker notes from PPTX.",
  "Files",
  "Open a PowerPoint file and choose whether to include speaker notes. Download a Markdown outline ordered by slide. Turn a lecture deck into text for review. Images and diagrams are not transcribed."
 ],
 [
  "pdfcompare",
  "PDF Text Compare",
  "Compare the text layers of two PDF versions by page.",
  "PDF",
  "Select the original PDF first and the revision second. Review changed, added or removed words for each page. Check a revised syllabus for deadline changes. Scanned pages and visual formatting need separate review."
 ],
 [
  "pdfsearch",
  "PDF Indexer",
  "Find keywords across a collection of PDF files.",
  "PDF",
  "Add PDFs and enter one phrase per line. Export matches by file, page and surrounding text. Build an index of every page mentioning a research topic in a reading packet."
 ],
 [
  "handouts",
  "PDF Handouts",
  "Lay out several PDF pages on each printable sheet.",
  "PDF",
  "Choose a layout and paper size. Export numbered pages with optional note lines. Page content is rendered to flat images. Print six lecture slides per sheet to reduce paper usage."
 ],
 [
  "word",
  "Word Document Maker",
  "Turn structured notes into an editable DOCX.",
  "Files",
  "Enter a document title and use heading and bullet markers to organize your draft. Download and edit the Word document. Convert a Markdown outline to a Word draft with headings and a bulleted list."
 ],
 [
  "mediafiles",
  "Office Image Extractor",
  "Recover original images from Office documents.",
  "Files",
  "Select a DOCX, PPTX or XLSX file. Inspect the embedded image list and save the originals as a ZIP. Recover a diagram from a slide deck without taking a screenshot."
 ],
 [
  "stack",
  "CSV Stacker",
  "Append tables while aligning different column orders.",
  "Data",
  "Add two or more CSVs. Choose either all columns or common fields and export with source filenames. Combine monthly reports even if the columns moved or one month added a field."
 ]
]
