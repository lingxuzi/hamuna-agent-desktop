/**
 * Shared Prism syntax highlighter with an explicit language set.
 *
 * The default `Prism` export of react-syntax-highlighter bundles refractor's
 * full catalogue (~300 languages, ~800KB minified) into the Markdown chunk —
 * measured in dist: Markdown-*.js was 1.26MB. Every chat open paid to parse
 * grammars for ABAP, ActionScript, Agda, … that a desktop agent never shows.
 *
 * `PrismLight` starts empty; we register the languages the app actually
 * produces or previews (see utils/languageUtils.ts + common chat fences).
 * Unregistered fences fall back to plain text inside react-syntax-highlighter
 * (refractor throws on unknown names and the library catches it), so nothing
 * breaks — a rare language just renders uncolored.
 *
 * Register in dependency order: grammars that build on others (jsx on markup +
 * javascript, tsx on jsx + typescript, cpp on c) assume their base is already
 * present. Aliases (js, ts, sh, shell, html, xml, yml, …) are installed by the
 * language modules themselves.
 */
import { PrismLight } from 'react-syntax-highlighter';

import markup from 'react-syntax-highlighter/dist/esm/languages/prism/markup';
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css';
import clike from 'react-syntax-highlighter/dist/esm/languages/prism/clike';
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript';
import jsx from 'react-syntax-highlighter/dist/esm/languages/prism/jsx';
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript';
import tsx from 'react-syntax-highlighter/dist/esm/languages/prism/tsx';

import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml';
import toml from 'react-syntax-highlighter/dist/esm/languages/prism/toml';
import ini from 'react-syntax-highlighter/dist/esm/languages/prism/ini';
import scss from 'react-syntax-highlighter/dist/esm/languages/prism/scss';
import less from 'react-syntax-highlighter/dist/esm/languages/prism/less';
import diff from 'react-syntax-highlighter/dist/esm/languages/prism/diff';
import markdown from 'react-syntax-highlighter/dist/esm/languages/prism/markdown';
import mermaid from 'react-syntax-highlighter/dist/esm/languages/prism/mermaid';
import graphql from 'react-syntax-highlighter/dist/esm/languages/prism/graphql';
import sql from 'react-syntax-highlighter/dist/esm/languages/prism/sql';
import docker from 'react-syntax-highlighter/dist/esm/languages/prism/docker';
import makefile from 'react-syntax-highlighter/dist/esm/languages/prism/makefile';

import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import powershell from 'react-syntax-highlighter/dist/esm/languages/prism/powershell';
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import ruby from 'react-syntax-highlighter/dist/esm/languages/prism/ruby';
import rust from 'react-syntax-highlighter/dist/esm/languages/prism/rust';
import go from 'react-syntax-highlighter/dist/esm/languages/prism/go';
import java from 'react-syntax-highlighter/dist/esm/languages/prism/java';
import kotlin from 'react-syntax-highlighter/dist/esm/languages/prism/kotlin';
import swift from 'react-syntax-highlighter/dist/esm/languages/prism/swift';
import c from 'react-syntax-highlighter/dist/esm/languages/prism/c';
import cpp from 'react-syntax-highlighter/dist/esm/languages/prism/cpp';
import csharp from 'react-syntax-highlighter/dist/esm/languages/prism/csharp';
import objectivec from 'react-syntax-highlighter/dist/esm/languages/prism/objectivec';
import php from 'react-syntax-highlighter/dist/esm/languages/prism/php';
import lua from 'react-syntax-highlighter/dist/esm/languages/prism/lua';
import perl from 'react-syntax-highlighter/dist/esm/languages/prism/perl';
import r from 'react-syntax-highlighter/dist/esm/languages/prism/r';
import dart from 'react-syntax-highlighter/dist/esm/languages/prism/dart';
import scala from 'react-syntax-highlighter/dist/esm/languages/prism/scala';
import elixir from 'react-syntax-highlighter/dist/esm/languages/prism/elixir';
import haskell from 'react-syntax-highlighter/dist/esm/languages/prism/haskell';
import nix from 'react-syntax-highlighter/dist/esm/languages/prism/nix';

const LANGUAGES: Array<[string, unknown]> = [
  ['markup', markup],
  ['css', css],
  ['clike', clike],
  ['javascript', javascript],
  ['jsx', jsx],
  ['typescript', typescript],
  ['tsx', tsx],
  ['json', json],
  ['yaml', yaml],
  ['toml', toml],
  ['ini', ini],
  ['scss', scss],
  ['less', less],
  ['diff', diff],
  ['markdown', markdown],
  ['mermaid', mermaid],
  ['graphql', graphql],
  ['sql', sql],
  ['docker', docker],
  ['makefile', makefile],
  ['bash', bash],
  ['powershell', powershell],
  ['python', python],
  ['ruby', ruby],
  ['rust', rust],
  ['go', go],
  ['java', java],
  ['kotlin', kotlin],
  ['swift', swift],
  ['c', c],
  ['cpp', cpp],
  ['csharp', csharp],
  ['objectivec', objectivec],
  ['php', php],
  ['lua', lua],
  ['perl', perl],
  ['r', r],
  ['dart', dart],
  ['scala', scala],
  ['elixir', elixir],
  ['haskell', haskell],
  ['nix', nix],
];

for (const [name, grammar] of LANGUAGES) {
  PrismLight.registerLanguage(name, grammar);
}

export default PrismLight;
