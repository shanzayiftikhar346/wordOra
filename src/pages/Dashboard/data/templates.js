const accent = '#2b579a';
const th = 'border:1px solid #bbb;padding:5px;text-align:left;background:#eef2f9';
const td = 'border:1px solid #bbb;padding:5px';

const title = (text, align = 'left') =>
  `<h1 style="margin:0 0 6px;font-size:28px;text-align:${align};color:${accent}">${text}</h1>`;

const heading = (text) =>
  `<h2 style="margin:18px 0 6px;padding-bottom:3px;border-bottom:2px solid ${accent};font-size:16px;color:${accent}">${text}</h2>`;

const plainHeading = (text) =>
  `<h3 style="margin:16px 0 6px;font-size:15px;color:#222">${text}</h3>`;

export const templates = [
  {
    id: 'blank',
    name: 'Blank Document',
    type: 'Document',
    featured: true,
    content: '<p><br></p>',
  },
  {
    id: 'resume',
    name: 'Resume',
    type: 'Resume',
    featured: true,
    content:
      title('Your Name') +
      `<p style="margin:0 0 10px;color:#555">City, Country · email@example.com · +92 300 0000000</p>` +
      heading('Summary') +
      `<p>Write two or three sentences about your skills, experience and goals.</p>` +
      heading('Experience') +
      `<p><b>Job Title</b> — Company Name <span style="float:right;color:#555">2024 – Present</span></p>
       <ul><li>Describe an achievement with a result.</li><li>Describe another responsibility or project.</li></ul>` +
      heading('Education') +
      `<p><b>Degree Name</b> — University <span style="float:right;color:#555">2022 – 2026</span></p>` +
      heading('Skills') +
      `<p>HTML · CSS · JavaScript · React · Git</p>`,
  },
  {
    id: 'business-letter',
    name: 'Business Letter',
    type: 'Letter',
    featured: true,
    content: `<p style="text-align:right">[Your Name]<br>[Your Address]<br>[Date]</p>
      <p>[Recipient Name]<br>[Company Name]<br>[Company Address]</p>
      <p><b>Subject: [Subject of the letter]</b></p>
      <p>Dear [Recipient Name],</p>
      <p>State the purpose of your letter in the opening paragraph.</p>
      <p>Add supporting details, dates or requests in the body.</p>
      <p>Close by saying what action you expect next, and thank the reader.</p>
      <p>Sincerely,<br><br>[Your Name]</p>`,
  },
  {
    id: 'report',
    name: 'Report',
    type: 'Report',
    featured: true,
    content:
      title('Report Title') +
      `<p style="margin:0 0 8px;color:#555">Prepared by [Your Name] · [Date]</p>` +
      heading('Executive Summary') +
      `<p>Summarise the purpose, main findings and conclusion in a short paragraph.</p>` +
      heading('Introduction') +
      `<p>Explain the background and the question this report answers.</p>` +
      heading('Findings') +
      `<ul><li>First key finding.</li><li>Second key finding.</li><li>Third key finding.</li></ul>` +
      heading('Conclusion') +
      `<p>Describe what the findings mean.</p>` +
      heading('Recommendations') +
      `<p>List the actions you recommend.</p>`,
  },
  {
    id: 'meeting-notes',
    name: 'Meeting Notes',
    type: 'Notes',
    featured: true,
    content:
      title('Meeting Notes') +
      `<p><b>Date:</b> [Date] &nbsp;&nbsp; <b>Time:</b> [Time]</p>
       <p><b>Attendees:</b> [Names]</p>` +
      heading('Agenda') +
      `<ol><li>Topic one</li><li>Topic two</li></ol>` +
      heading('Discussion') +
      `<p>Summarise the main points that were discussed.</p>` +
      heading('Action Items') +
      `<table style="width:100%;border-collapse:collapse;font-size:13px">
         <tr><th style="${th}">Task</th><th style="${th}">Owner</th><th style="${th}">Due</th></tr>
         <tr><td style="${td}">&nbsp;</td><td style="${td}">&nbsp;</td><td style="${td}">&nbsp;</td></tr>
         <tr><td style="${td}">&nbsp;</td><td style="${td}">&nbsp;</td><td style="${td}">&nbsp;</td></tr>
       </table>`,
  },
  {
    id: 'project-proposal',
    name: 'Project Proposal',
    type: 'Proposal',
    featured: true,
    content:
      title('Project Proposal') +
      `<p style="margin:0 0 8px;color:#555">Prepared by [Your Name] · [Date]</p>` +
      heading('Overview') +
      `<p>Describe the project and the problem it solves.</p>` +
      heading('Objectives') +
      `<ul><li>Objective one.</li><li>Objective two.</li></ul>` +
      heading('Timeline') +
      `<table style="width:100%;border-collapse:collapse;font-size:13px">
         <tr><th style="${th}">Phase</th><th style="${th}">Duration</th></tr>
         <tr><td style="${td}">Planning</td><td style="${td}">1 week</td></tr>
         <tr><td style="${td}">Development</td><td style="${td}">4 weeks</td></tr>
       </table>` +
      heading('Budget') +
      `<p>Estimate the cost and resources required.</p>` +
      heading('Conclusion') +
      `<p>Explain why this project should go ahead.</p>`,
  },
  {
    id: 'academic-assignment',
    name: 'Academic Assignment',
    type: 'Assignment',
    featured: true,
    content:
      `<p style="margin:0">Name: [Your Name]<br>Roll No: [Roll Number]<br>Course: [Course Name]<br>Instructor: [Instructor Name]<br>Date: [Date]</p>
       <h1 style="text-align:center;margin:26px 0 14px;font-size:24px">Assignment Title</h1>` +
      plainHeading('Introduction') +
      `<p>Introduce the topic and state what the assignment covers.</p>` +
      plainHeading('Main Discussion') +
      `<p>Present your arguments, explanations and examples.</p>` +
      plainHeading('Conclusion') +
      `<p>Summarise your main points.</p>` +
      plainHeading('References') +
      `<ol><li>Author, <i>Title</i>, Year.</li></ol>`,
  },
  {
    id: 'personal-notes',
    name: 'Personal Notes',
    type: 'Notes',
    featured: true,
    content:
      title('My Notes') +
      `<p style="margin:0 0 8px;color:#555">[Date]</p>` +
      heading('Key Points') +
      `<ul><li>Write your first point here.</li><li>Write your second point here.</li></ul>` +
      heading('To-Do') +
      `<p>☐ First task<br>☐ Second task<br>☐ Third task</p>`,
  },
  {
    id: 'cover-letter',
    name: 'Cover Letter',
    type: 'Letter',
    featured: false,
    content:
      title('Your Name') +
      `<p style="margin:0 0 14px;color:#555">email@example.com · +92 300 0000000</p>
       <p>[Date]</p>
       <p>Dear Hiring Manager,</p>
       <p>I am writing to apply for the [Position] role at [Company].</p>
       <p>Explain why you are a strong fit, using one or two achievements.</p>
       <p>Thank you for your time and consideration.</p>
       <p>Sincerely,<br>[Your Name]</p>`,
  },
  {
    id: 'meeting-agenda',
    name: 'Meeting Agenda',
    type: 'Notes',
    featured: false,
    content:
      title('Meeting Agenda') +
      `<p><b>Date:</b> [Date] &nbsp;&nbsp; <b>Location:</b> [Location]</p>` +
      heading('Topics') +
      `<ol><li>Welcome and introductions (5 min)</li><li>Main topic (20 min)</li><li>Questions (10 min)</li></ol>` +
      heading('Next Steps') +
      `<p>Decide who does what before the next meeting.</p>`,
  },
  {
    id: 'checklist',
    name: 'To-Do Checklist',
    type: 'Notes',
    featured: false,
    content:
      title('Checklist') +
      `<p style="margin:0 0 8px;color:#555">[Project or date]</p>
       <p>☐ Task one<br>☐ Task two<br>☐ Task three<br>☐ Task four<br>☐ Task five</p>`,
  },
    {
    id: 'welcome',
    name: 'Welcome to WordOra',
    type: 'Document',
    featured: false,
    content:
      title('Welcome to WordOra') +
      `<p>This is your new document. Here are a few things to try:</p>
       <ul><li>Format text with the toolbar.</li><li>Open the <b>File</b> tab to save, print or export.</li><li>Find all your documents on the dashboard.</li></ul>
       <p>Delete this text and start writing.</p>`,
  },
  {
    id: 'single-spaced',
    name: 'Single Spaced',
    type: 'Document',
    featured: false,
    content: `<p style="margin:0;line-height:1">Start typing here. This document uses single line spacing with no extra space between paragraphs.</p>
      <p style="margin:0;line-height:1"><br></p>`,
  },
  {
    id: 'calendar',
    name: 'Snapshot Calendar',
    type: 'Document',
    featured: false,
    content: (() => {
      const cell =
        'border:1px solid #bbb;padding:10px 4px;height:54px;vertical-align:top;font-size:13px';
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      let rows = '';
      let day = 1;
      for (let r = 0; r < 5; r += 1) {
        rows += '<tr>';
        for (let c = 0; c < 7; c += 1) {
          rows += `<td style="${cell}">${day <= 30 ? day : ''}</td>`;
          day += 1;
        }
        rows += '</tr>';
      }
      const head = names
        .map((n) => `<th style="${th};text-align:center">${n}</th>`)
        .join('');
      return (
        title('Month Year', 'center') +
        `<table style="width:100%;border-collapse:collapse"><tr>${head}</tr>${rows}</table>`
      );
    })(),
  },
  {
    id: 'toc',
    name: 'Insert Your First Table of Contents',
    type: 'Document',
    featured: false,
    content:
      title('Table of Contents') +
      `<p>Chapter 1 — Introduction <span style="float:right">1</span></p>
       <p>Chapter 2 — Main Topic <span style="float:right">3</span></p>
       <p>Chapter 3 — Conclusion <span style="float:right">6</span></p>` +
      heading('Chapter 1 — Introduction') +
      `<p>Start writing here.</p>` +
      heading('Chapter 2 — Main Topic') +
      `<p>Start writing here.</p>` +
      heading('Chapter 3 — Conclusion') +
      `<p>Start writing here.</p>`,
  },
];