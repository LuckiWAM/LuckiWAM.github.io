const extraCatalog=[
 [
  "practice",
  "Practice Exam Builder",
  "Create a shuffled multiple-choice exam with an answer key.",
  "College",
  "Choose a saved deck or paste at least four prompt and answer pairs. Save the exam and separate teacher key. Use short answers in the same subject so the distractors make sense."
 ],
 [
  "cardprint",
  "Printable Flashcards",
  "Print a double-sided deck with aligned backs and cut lines.",
  "College",
  "Load a saved deck or paste prompts and answers. Print at actual size, flipping on the long edge. Test alignment with one sheet before printing the whole deck."
 ],
 [
  "spaced",
  "Spaced Review",
  "Review due cards and schedule your next recall session.",
  "College",
  "Load a saved deck or paste a new set. Reveal each answer and rate recall. The same card text restores its schedule in this browser. Mark a hard card Again to revisit it sooner than an easy one."
 ],
 [
  "readingplan",
  "Reading Planner",
  "Divide books into daily page ranges and calendar events.",
  "College",
  "Enter reading ranges, dates and available days. Export the schedule to your calendar. Divide three textbooks across weekdays before an exam."
 ],
 [
  "rubric",
  "Rubric Grader",
  "Score criteria and generate a feedback report.",
  "College",
  "Enter maximums, earned points and feedback for each criterion. Export a printable assessment. Use separate rows for argument, evidence and organization."
 ],
 [
  "milestones",
  "Paper Planner",
  "Work backward from submission to research and draft dates.",
  "College",
  "Choose your due date and enter sequential stages with working days. Check the latest start and import deadlines. Reserve two days for revision before submitting a paper."
 ],
 [
  "syllabus",
  "Syllabus Scanner",
  "Find dated assignments in notes and export a calendar.",
  "College",
  "Paste text or import a file. Choose a default year and check the matched dates before downloading. Use lines like March 14 — Midterm or 2027-03-21 Project due."
 ],
 [
  "deckslides",
  "PowerPoint Builder",
  "Make an editable slide deck from a structured outline.",
  "Files",
  "Start each slide with a heading and enter bullet points below it. Pick a theme and download a PPTX. Turn your paper outline into a five-minute presentation."
 ],
 [
  "jobfit",
  "Résumé Match",
  "Compare a résumé with job requirements and find missing terms.",
  "Business",
  "Paste a description and résumé. Add important phrases to track exact matches. Review the gaps before editing. Track SQL and project management if they are relevant to the job."
 ],
 [
  "mailmerge",
  "Mail Merge",
  "Personalize a batch of documents from a CSV template.",
  "Business",
  "Use header names in double braces. Check the preview and download separate files in a ZIP. Nothing is sent. Write Hello {{Name}} to personalize a class invitation."
 ],
 [
  "overlap",
  "Source Overlap",
  "Locate shared passages between a draft and a source.",
  "Writing",
  "Paste two texts and set the smallest matching word run. Check each match in context. Look for passages that still need quotations or a citation."
 ],
 [
  "masktext",
  "Contact Scrubber",
  "Replace private contact details with consistent labels.",
  "Writing",
  "Paste text, add custom names and review all replacements. Automatic patterns may miss sensitive details. Mask repeated email addresses in an interview transcript."
 ],
 [
  "concordance",
  "Concordance",
  "See every occurrence of a phrase in its surrounding text.",
  "Writing",
  "Paste a reading, enter a term and choose context width. Download a keyword-in-context table. Compare how a term is used across chapters."
 ],
 [
  "timesheet",
  "Timesheet Builder",
  "Total shifts, unpaid breaks and hours by project.",
  "Business",
  "Enter dates, projects and 24-hour start and finish times. Review overlap warnings. Log a night shift ending after midnight and subtract a break."
 ],
 [
  "critical",
  "Critical Path Planner",
  "Find dependencies, slack and tasks that control the finish date.",
  "Business",
  "List tasks with durations and predecessors. Inspect the critical tasks and export timings. Model design and testing as parallel tasks followed by release."
 ],
 [
  "profilecsv",
  "Data Quality Audit",
  "Profile missing cells, repeated rows and unusual numbers.",
  "Data",
  "Import a table with headers. Check inferred types and possible outliers before cleaning. Compare missing and distinct counts in a survey export."
 ],
 [
  "reconcile",
  "Table Reconciliation",
  "Compare two CSV versions by key and identify changed cells.",
  "Data",
  "Use the same unique key in both files. Choose how to handle case and whitespace. Find changed quantities after a stock count."
 ],
 [
  "unpivot",
  "Unpivot Table",
  "Turn wide spreadsheet columns into tidy long-form rows.",
  "Data",
  "List identifiers to keep. Each other header becomes a measurement name. Convert monthly columns to one month and value pair per row."
 ],
 [
  "fuzzy",
  "Fuzzy Duplicate Finder",
  "Rank near matches despite typos and punctuation.",
  "Data",
  "Choose a field, set the similarity threshold and inspect candidate pairs before merging anything. Review slight spelling differences in a supplier list."
 ],
 [
  "forecast",
  "Time Series Forecast",
  "Estimate a trend and compare forecasts against a holdout.",
  "Data",
  "Enter equally spaced values in time order. Compare forecast errors and export future estimates. Project weekly turnout from attendance history."
 ],
 [
  "correlations",
  "Correlation Heatmap",
  "Explore Pearson or rank correlations across variables.",
  "Data",
  "Use a numeric table with headers and no missing cells. Compare linear and rank associations. Compare three measurements from a survey."
 ],
 [
  "anova",
  "One-way ANOVA",
  "Compare group means with an F test and effect size.",
  "Data",
  "Provide an independent sample per row. Check residual normality and similar variances before interpreting the test. Compare results across three class sections."
 ],
 [
  "bootstrap",
  "Bootstrap Intervals",
  "Estimate uncertainty by resampling observations.",
  "Data",
  "Paste an independent sample. Pick the statistic, replication count and seed for a repeatable percentile interval. Compare uncertainty in the median and mean of a skewed sample."
 ],
 [
  "clusters",
  "Cluster Explorer",
  "Group observations with k-means and inspect centroids.",
  "Data",
  "Use complete numeric rows and choose a cluster count. Inspect labels and centers in original units. Segment study habits by hours, attendance and practice scores."
 ],
 [
  "pca",
  "Principal Components",
  "Reduce a numeric table and inspect loadings and scores.",
  "Data",
  "Paste numeric columns with headers. Review variance explained, component weights and projected observations. Explore correlated survey responses on two axes."
 ],
 [
  "multireg",
  "Multiple Regression",
  "Fit a model with several predictors and inspect residuals.",
  "Math",
  "Place predictors first and response last. Use independent columns and more rows than coefficients. Model travel time using distance and number of stops."
 ],
 [
  "curvefit",
  "Polynomial Curve Fit",
  "Fit a polynomial and evaluate it at a new point.",
  "Math",
  "Enter x and y pairs. Compare degrees and check residuals to avoid overfitting. Fit a quadratic to a ball’s height measurements."
 ],
 [
  "ode",
  "Differential Equation Solver",
  "Solve a first-order initial value problem with RK4.",
  "Math",
  "Enter a slope in x and y, the initial point and the final x. Compare step refinements. Solve y′ = y from zero to one with initial value one."
 ],
 [
  "spline",
  "Cubic Spline",
  "Interpolate a smooth curve through measured points.",
  "Math",
  "Enter distinct x values with measured y values. Choose an interior point to estimate. Estimate a value between two time stamps without extrapolation."
 ],
 [
  "pathfinder",
  "Shortest Path",
  "Find the lowest-cost path through a weighted network.",
  "Math",
  "Enter edges and nonnegative costs. Pick the start and destination and choose the direction rules. Compare routes with a transfer against a direct connection."
 ],
 [
  "assignment",
  "Optimal Assignment",
  "Pair people with tasks at minimum total cost.",
  "Math",
  "Enter a square cost matrix, one row per person and column per task. Review the optimal pairing. Distribute four jobs to minimize estimated completion hours in total."
 ],
 [
  "linearplan",
  "Linear Optimizer",
  "Optimize a linear objective under resource constraints.",
  "Math",
  "Enter per-unit objective values and constraints in matching variable order. Variables are nonnegative and continuous. Maximize output for two products sharing hours and supplies."
 ],
 [
  "booklet",
  "Booklet Imposer",
  "Reorder and pair PDF pages for folding into a booklet.",
  "PDF",
  "Choose a paper size. Print landscape, double-sided with short-edge binding and fold down the middle. An eight-page booklet places pages eight and one on the front."
 ],
 [
  "formfill",
  "PDF Form Filler",
  "Fill existing interactive PDF fields and export a copy.",
  "PDF",
  "Open an unlocked AcroForm PDF. Edit supported fields, then choose whether to flatten them. Fill a registration form with text and checkboxes."
 ],
 [
  "tocpdf",
  "PDF Contents Page",
  "Add a clickable table of contents to a long PDF.",
  "PDF",
  "List original page numbers and section titles. Open the output in a link-aware PDF reader. Add navigation to a collection of course readings."
 ],
 [
  "trimpage",
  "PDF Margin Cropper",
  "Crop page margins with separate controls for each side.",
  "PDF",
  "Set edge percentages and check the preview. Cropped content remains in the file. Hide scan borders before printing a handout."
 ],
 [
  "overlaypdf",
  "PDF Letterhead",
  "Layer a template PDF over or under another document.",
  "PDF",
  "Choose the document first and a one-page design second. Review alignment and opacity. Add a translucent letterhead to every page of a report."
 ],
 [
  "sizeparts",
  "PDF Size Splitter",
  "Split a PDF into consecutive parts under a size limit.",
  "PDF",
  "Enter the maximum size per part. Individual pages must fit. Download the numbered files together. Prepare multiple attachments for an upload portal."
 ],
 [
  "stitch",
  "Screenshot Stitcher",
  "Join scrolling screenshots and detect shared edges.",
  "Images",
  "Add same-width screenshots in order. Check overlap estimates and adjust manually if needed. Join consecutive captures of a long conversation."
 ],
 [
  "imagediff",
  "Image Difference Map",
  "Highlight changed pixels and measure visual differences.",
  "Images",
  "Choose two equal-size images. Set the tolerance to ignore minor changes. Compare two design revisions at the same resolution."
 ],
 [
  "poster",
  "Tiled Poster Printer",
  "Enlarge one image across overlapping printable sheets.",
  "Images",
  "Choose paper, column count and overlap. Print at actual size and trim the margins. Make a wall chart from a classroom diagram."
 ],
 [
  "sprites",
  "Sprite Atlas",
  "Pack images into a sprite sheet with JSON frame coordinates.",
  "Images",
  "Choose animation frames or icons. Set columns and padding and save both outputs. Combine interface icons into a single transparent texture."
 ],
 [
  "duotone",
  "Duotone Studio",
  "Map photo brightness to two custom colors in batches.",
  "Images",
  "Choose colors for dark and bright pixels. Adjust the blend and preview the result. Give several event photos the same two-color treatment."
 ],
 [
  "trimimage",
  "Auto-trim Images",
  "Remove uniform borders from a batch of assets.",
  "Images",
  "Set edge tolerance and padding. Check the detected bounds before using the cropped image. Trim empty space around transparent logos."
 ],
 [
  "contrast",
  "Contrast Inspector",
  "Test text against a palette and suggest readable alternatives.",
  "Images",
  "Enter a foreground color and several backgrounds. Compare ratios against a chosen target. Find a readable link color for a light and dark theme."
 ],
 [
  "contacts",
  "Contact List Exporter",
  "Turn a multi-contact vCard into a spreadsheet.",
  "Files",
  "Choose a plain-text VCF export. Check names, organizations, phone numbers and email addresses. Consolidate a phone address book into a CSV."
 ],
 [
  "agenda",
  "Calendar Inspector",
  "Audit events, recurrence rules and overlaps in an ICS file.",
  "Files",
  "Import a calendar. Check listed event times and conflicts within matching time zones. Repetitions are listed as rules. Review a class schedule before importing it."
 ],
 [
  "transcript",
  "Subtitle Transcript",
  "Convert captions into readable timestamped paragraphs.",
  "Media",
  "Open SRT or WebVTT. Choose a pause threshold and whether to keep timestamps. Turn a recorded lecture’s captions into study notes."
 ],
 [
  "epub",
  "EPUB Builder",
  "Create an offline ebook with chapters and navigation.",
  "Files",
  "Enter a book title and author. Start each chapter with a heading and save an EPUB. Combine original course notes into a portable reader file."
 ],
 [
  "workbook",
  "Workbook Assembler",
  "Combine several tables into named Excel worksheets.",
  "Data",
  "Select CSV or TSV files together. Check the sheet names and choose text or numeric cells. Keep one sheet per month while preserving IDs with leading zeros."
 ]
]
