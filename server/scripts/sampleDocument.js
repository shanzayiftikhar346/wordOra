// A formatted document written the way Quill 2 writes it, plus a list of
// harmful pieces. Used by both test scripts.

export const FORMATTED_HTML = [
  '<h1 class="ql-align-center">Annual Report</h1>',
  '<p class="ql-font-georgia ql-indent-1"><strong>Bold</strong>, <em>italic</em>, <u>underline</u> and <s>strike</s>.</p>',
  '<p><span style="color: rgb(230, 0, 0);">red text</span> <span style="background-color: rgb(255, 255, 0);">highlighted</span> <span style="font-size: 18pt;">big</span> <span class="ql-font-arial" style="color: #2b579a;">blue arial</span></p>',
  '<p style="line-height: 1.5; text-align: justify;">Spaced paragraph</p>',
  '<ol><li data-list="bullet"><span class="ql-ui" contenteditable="false"></span>Bullet one</li><li data-list="bullet"><span class="ql-ui" contenteditable="false"></span>Bullet two</li></ol>',
  '<ol><li data-list="ordered"><span class="ql-ui" contenteditable="false"></span>First</li><li data-list="ordered"><span class="ql-ui" contenteditable="false"></span>Second</li></ol>',
  '<ol><li data-list="checked"><span class="ql-ui" contenteditable="false"></span>Done</li><li data-list="unchecked"><span class="ql-ui" contenteditable="false"></span>To do</li></ol>',
  '<div class="wo-page-break" contenteditable="false" data-wo-page-break="true" aria-label="Page Break"></div>',
  '<p>A <a href="https://example.com/page" target="_blank">link</a>, H<sub>2</sub>O and x<sup>2</sup>.</p>',
  '<blockquote>A quote</blockquote>',
  '<pre class="ql-syntax" spellcheck="false">const a = 1;</pre>',
  '<table style="border-collapse:collapse"><tbody><tr><th style="border:1px solid #bbb;padding:5px">Head</th></tr><tr><td colspan="1" style="border:1px solid #bbb;padding:5px">Cell</td></tr></tbody></table>',
  '<p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" width="40" alt="dot"></p>',
].join('\n');

export const HARMFUL_HTML = [
  '<p>Safe text</p>',
  "<script>alert('xss1')</script>",
  '<img src="x" onerror="alert(\'xss2\')">',
  '<a href="javascript:alert(\'xss3\')">bad link</a>',
  '<iframe src="https://evil.example.com"></iframe>',
  '<p style="background:url(javascript:alert(\'xss4\'));color:red;position:fixed;top:0">styled</p>',
  '<div onclick="alert(\'xss5\')">click</div>',
  '<svg onload="alert(\'xss6\')"></svg>',
  '<style>body{display:none}</style>',
  '<form action="https://evil.example.com"><input name="x"></form>',
  '<object data="evil.swf"></object>',
  '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">data link</a>',
  '<img src="javascript:alert(\'xss7\')">',
  "<p style=\"width:expression(alert('xss8'))\">expr</p>",
].join('\n');

// Things that MUST still be there after cleaning
export function keptChecks(html) {
  return [
    ['class ql-align-center', /class="[^"]*ql-align-center/.test(html)],
    ['class ql-font-georgia', /ql-font-georgia/.test(html)],
    ['class ql-indent-1', /ql-indent-1/.test(html)],
    ['class ql-font-arial', /ql-font-arial/.test(html)],
    ['class ql-syntax', /ql-syntax/.test(html)],
    ['class ql-ui (list marker)', /class="ql-ui"/.test(html)],
    ['style color: rgb(...)', /style="[^"]*color:\s*rgb\(230,\s*0,\s*0\)/.test(html)],
    ['style background-color', /background-color:\s*rgb\(255,\s*255,\s*0\)/.test(html)],
    ['style font-size', /font-size:\s*18pt/.test(html)],
    ['style color: #hex', /color:\s*#2b579a/i.test(html)],
    ['style line-height', /line-height:\s*1\.5/.test(html)],
    ['style text-align', /text-align:\s*justify/.test(html)],
    ['style table border', /border:\s*1px solid #bbb/.test(html)],
    ['data-list="bullet"', /data-list="bullet"/.test(html)],
    ['data-list="ordered"', /data-list="ordered"/.test(html)],
    ['data-list="checked"', /data-list="checked"/.test(html)],
    ['data-list="unchecked"', /data-list="unchecked"/.test(html)],
    ['page break class', /wo-page-break/.test(html)],
    ['page break data attribute', /data-wo-page-break="true"/.test(html)],
    ['contenteditable="false"', /contenteditable="false"/.test(html)],
    ['link href', /href="https:\/\/example\.com\/page"/.test(html)],
    ['link rel noopener', /rel="noopener noreferrer"/.test(html)],
    ['bold, italic, underline, strike', /<strong>/.test(html) && /<em>/.test(html) && /<u>/.test(html) && /<s>/.test(html)],
    ['subscript and superscript', /<sub>/.test(html) && /<sup>/.test(html)],
    ['blockquote and code block', /<blockquote>/.test(html) && /<pre/.test(html)],
    ['heading', /<h1/.test(html)],
    ['table with colspan', /<table/.test(html) && /<td[^>]*colspan="1"/.test(html)],
    ['picture (data address)', /<img[^>]*src="data:image\/png;base64,/.test(html)],
  ];
}

// Things that MUST be gone after cleaning
export function removedChecks(html) {
  return [
    ['<script> tag', !/<script/i.test(html)],
    ['script code', !/xss1/.test(html)],
    ['onerror', !/onerror/i.test(html)],
    ['javascript: address', !/javascript:/i.test(html)],
    ['<iframe>', !/<iframe/i.test(html)],
    ['url(...) in a style', !/url\(/i.test(html)],
    ['position:fixed style', !/position\s*:/i.test(html)],
    ['onclick', !/onclick/i.test(html)],
    ['<svg>', !/<svg/i.test(html)],
    ['onload', !/onload/i.test(html)],
    ['<style> tag', !/<style/i.test(html)],
    ['<form> and <input>', !/<form/i.test(html) && !/<input/i.test(html)],
    ['<object>', !/<object/i.test(html)],
    ['data: link', !/href="data:/i.test(html)],
    ['expression(...)', !/expression\(/i.test(html)],
    ['safe text is still there', /Safe text/.test(html)],
    ['safe style (color:red) is still there', /color:\s*red/.test(html)],
  ];
}
