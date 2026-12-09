// Runtime mínimo que interpreta as telas .dc.html do canvas de design com React.
// Fonte única: as telas em src/screens são as mesmas do canvas; este arquivo só as executa.
// Suporta: holes {{ caminho }}, <sc-for>, <sc-if>, eventos (onClick/onChange), links entre telas.
import React from 'react';

const h = React.createElement;

const EVENT_MAP = { onclick: 'onClick', onchange: 'onChange', oninput: 'onInput', onblur: 'onBlur', onfocus: 'onFocus', onkeydown: 'onKeyDown', onsubmit: 'onSubmit' };
const ATTR_MAP = { class: 'className', for: 'htmlFor', readonly: 'readOnly', tabindex: 'tabIndex', maxlength: 'maxLength', colspan: 'colSpan', rowspan: 'rowSpan', autocomplete: 'autoComplete' };
const BOOL_ATTRS = new Set(['disabled', 'checked', 'readOnly', 'required', 'selected', 'hidden']);
const HOLE_ONLY = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
const HOLE_ANY = /\{\{\s*([^}]+?)\s*\}\}/g;

/** Separa helmet (CSS/fontes), markup, título e script de lógica de um arquivo .dc.html. */
export function parseDcFile(source) {
  const title = (source.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  const xdc = (source.match(/<x-dc>([\s\S]*?)<\/x-dc>/) || [])[1] || '';
  const helmet = (xdc.match(/<helmet>([\s\S]*?)<\/helmet>/) || [])[1] || '';
  const markup = xdc.replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  const script = (source.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/) || [])[1] || '';
  const tpl = document.createElement('template');
  tpl.innerHTML = markup.trim();
  return { title, helmet, tree: tpl.content, script };
}

function lookup(path, scope) {
  path = path.trim();
  if (path === 'true') return true;
  if (path === 'false') return false;
  if (path === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
  if (/^'.*'$|^".*"$/.test(path)) return path.slice(1, -1);
  const parts = path.split('.');
  let cur = scope[parts[0]];
  for (let i = 1; i < parts.length && cur != null; i++) cur = cur[parts[i]];
  return cur;
}

function evalAttr(raw, scope) {
  const only = raw.match(HOLE_ONLY);
  if (only) return lookup(only[1], scope);
  if (raw.includes('{{')) return raw.replace(HOLE_ANY, (_, p) => { const v = lookup(p, scope); return v == null ? '' : String(v); });
  return raw;
}

function styleToObject(str) {
  const out = {};
  String(str).split(';').forEach((decl) => {
    const i = decl.indexOf(':');
    if (i < 0) return;
    const prop = decl.slice(0, i).trim();
    const val = decl.slice(i + 1).trim();
    if (!prop || !val) return;
    const key = prop.startsWith('--') ? prop : prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[key] = val;
  });
  return out;
}

function propName(name, isSvg) {
  if (EVENT_MAP[name]) return EVENT_MAP[name];
  if (ATTR_MAP[name]) return ATTR_MAP[name];
  if (isSvg && name.includes('-') && !name.startsWith('aria-') && !name.startsWith('data-')) {
    return name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  }
  return name;
}

/** Converte um link para outra tela (Ex.: PMO.dc.html) em rota local. */
let resolveScreenHref = (href) => href;
export function setHrefResolver(fn) { resolveScreenHref = fn; }

function renderNode(node, scope, key) {
  if (node.nodeType === 3) {
    const text = node.textContent;
    if (!text.trim() && text.includes('\n')) return null;
    if (!text.includes('{{')) return text;
    return text.replace(HOLE_ANY, (_, p) => { const v = lookup(p, scope); return v == null ? '' : String(v); });
  }
  if (node.nodeType !== 1) return null;
  const tag = node.tagName.toLowerCase();

  if (tag === 'sc-if') {
    const raw = node.getAttribute('value') || '';
    return evalAttr(raw, scope) ? h(React.Fragment, { key }, renderChildren(node, scope)) : null;
  }
  if (tag === 'sc-for') {
    const list = evalAttr(node.getAttribute('list') || '', scope) || [];
    const as = node.getAttribute('as') || 'item';
    return h(React.Fragment, { key }, (Array.isArray(list) ? list : []).map((item, i) =>
      h(React.Fragment, { key: i }, renderChildren(node, Object.assign(Object.create(scope), { [as]: item, $index: i })))));
  }
  if (tag === 'script' || tag === 'link' || tag === 'meta') return null;

  const isSvg = node.namespaceURI === 'http://www.w3.org/2000/svg';
  const props = { key };
  for (const attr of Array.from(node.attributes)) {
    if (attr.name.startsWith('hint-')) continue;
    const name = propName(attr.name, isSvg);
    let value = evalAttr(attr.value, scope);
    if (name === 'style') { props.style = styleToObject(value); continue; }
    if (BOOL_ATTRS.has(name)) { value = value === '' ? true : !!value && value !== 'false'; }
    if (name === 'href' && typeof value === 'string' && /\.dc\.html$/.test(value)) value = resolveScreenHref(value);
    props[name] = value;
  }
  // Inputs com value controlado precisam de onChange; sem handler, deixam de ser editáveis por intenção.
  if ((tag === 'input' || tag === 'textarea' || tag === 'select') && 'value' in props) {
    if (props.value == null) props.value = '';
    if (!props.onChange) props.readOnly = true;
  }
  if (tag === 'input' && 'checked' in props && !props.onChange) props.readOnly = true;
  const kids = renderChildren(node, scope);
  const voidTag = /^(input|img|br|hr|meta|link)$/.test(tag);
  return voidTag || tag === 'textarea' ? h(tag, props) : h(tag, props, ...kids);
}

function renderChildren(node, scope) {
  const out = [];
  Array.from(node.childNodes).forEach((c, i) => { const r = renderNode(c, scope, i); if (r !== null && r !== undefined) out.push(r); });
  return out;
}

/** Monta o componente React de uma tela a partir do arquivo .dc.html. */
export function buildScreen(source) {
  const parsed = parseDcFile(source);
  class DCLogic extends React.Component {
    renderVals() { return {}; }
    render() {
      const vals = this.renderVals() || {};
      return h(React.Fragment, null, renderChildren(parsed.tree, vals));
    }
  }
  // eslint-disable-next-line no-new-func
  const Component = new Function('DCLogic', `${parsed.script}\nreturn Component;`)(DCLogic);
  return { Component, title: parsed.title, helmet: parsed.helmet };
}
