# codecaio

Biblioteca para extrair informações de código JavaScript (AST), como variáveis, chamadas de API (fetch/axios), funções, imports/exports e possíveis chaves expostas.

## Instalação

```bash
npm i codecaio
```

## Uso

```js
import parse from 'codecaio';

const parser = parse('const API_KEY = \"abc123\";');

console.log(parser.vars());
console.log(parser.keys());
```

## API

- `parse(code: string)` → retorna uma instância de `CodeParser`
- `CodeParser#vars()`
- `CodeParser#calls(functionName?)`
- `CodeParser#apis()`
- `CodeParser#routes()`
- `CodeParser#keys()`
- `CodeParser#funcs()`
- `CodeParser#imports()`
- `CodeParser#exports()`
- `CodeParser#has(pattern)`
- `CodeParser#lines(start, end?)`

## Documentação HTML

Abra `index.html` no navegador para uma documentação mais detalhada e navegável.
