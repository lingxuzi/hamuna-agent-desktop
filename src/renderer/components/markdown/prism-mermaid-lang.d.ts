// @types/react-syntax-highlighter has no entry for the prism mermaid grammar
// even though the runtime file ships in the package. Declare it here so the
// shared PrismLight module can register it for MermaidDiagram's source view.
declare module 'react-syntax-highlighter/dist/esm/languages/prism/mermaid' {
  const grammar: unknown;
  export default grammar;
}
