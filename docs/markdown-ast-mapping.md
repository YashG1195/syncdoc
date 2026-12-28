# Markdown-to-AST-JSON Mapping

`markdownToAst(markdown)` in [markdownToAst.js](file:///c:/Users/Yash/OneDrive/PC/PROJECTS/syncdoc/server/utils/markdownToAst.js) uses `marked.lexer(markdown)` to tokenize Markdown and map each block token into SyncDoc's validated recursive AST format ([Document.js](file:///c:/Users/Yash/OneDrive/PC/PROJECTS/syncdoc/server/models/Document.js)).

## Mapping Diagram

```mermaid
flowchart LR
  MD["Markdown Document"] --> LEX["marked.lexer(markdown)"]
  LEX --> ROOT["root: list (attrs.documentRoot = true)"]

  LEX -->|"heading (depth 1..6)"| H["heading (attrs.level = depth)"]
  LEX -->|"paragraph / text"| P["paragraph (attrs = {})"]
  LEX -->|"code (lang, text)"| C["codeBlock (attrs.language = lang)"]
  LEX -->|"list (ordered, items)"| L["list (attrs.ordered = bool)"]
  L --> LI["paragraph (attrs.listItem = true)"]
  LI -->|"nested list"| L

  ROOT --> H
  ROOT --> P
  ROOT --> C
  ROOT --> L
```

## Sample Input & Output

### Input Markdown

```markdown
# SyncDoc Architecture

Real-time collaborative editing with **Yjs**.

- CRDT state sync
  - State vector exchange
- Operational soft locks

```js
const ydoc = new Y.Doc();
```
```

### Output AST JSON

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "type": "list",
  "content": "",
  "attrs": { "documentRoot": true },
  "children": [
    {
      "id": "00000000-0000-4000-8000-000000000002",
      "type": "heading",
      "content": "SyncDoc Architecture",
      "attrs": { "level": 1 },
      "children": []
    },
    {
      "id": "00000000-0000-4000-8000-000000000003",
      "type": "paragraph",
      "content": "Real-time collaborative editing with **Yjs**.",
      "attrs": {},
      "children": []
    },
    {
      "id": "00000000-0000-4000-8000-000000000004",
      "type": "list",
      "content": "",
      "attrs": { "ordered": false },
      "children": [
        {
          "id": "00000000-0000-4000-8000-000000000005",
          "type": "paragraph",
          "content": "CRDT state sync",
          "attrs": { "listItem": true },
          "children": [
            {
              "id": "00000000-0000-4000-8000-000000000006",
              "type": "list",
              "content": "",
              "attrs": { "ordered": false },
              "children": [
                {
                  "id": "00000000-0000-4000-8000-000000000007",
                  "type": "paragraph",
                  "content": "State vector exchange",
                  "attrs": { "listItem": true },
                  "children": []
                }
              ]
            }
          ]
        },
        {
          "id": "00000000-0000-4000-8000-000000000008",
          "type": "paragraph",
          "content": "Operational soft locks",
          "attrs": { "listItem": true },
          "children": []
        }
      ]
    },
    {
      "id": "00000000-0000-4000-8000-000000000009",
      "type": "codeBlock",
      "content": "const ydoc = new Y.Doc();",
      "attrs": { "language": "js" },
      "children": []
    }
  ]
}
```
