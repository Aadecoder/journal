import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})

const results = []
async function test(name, fn) {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`ok - ${name}`)
  } catch (error) {
    results.push({ name, ok: false, error })
    console.error(`not ok - ${name}`)
    console.error(error)
  }
}

try {
  const ollama = await server.ssrLoadModule('/src/lib/ai/ollama.ts')
  const daily = await server.ssrLoadModule('/src/lib/markdown/daily.ts')
  const reflection = await server.ssrLoadModule('/src/lib/markdown/reflection.ts')
  const prompt = await server.ssrLoadModule('/src/lib/ai/prompt.ts')
  const filesystem = await server.ssrLoadModule('/src/lib/vault/filesystem.ts')

  function streamResponse(lines, status = 200) {
    const encoder = new TextEncoder()
    const body = new ReadableStream({
      start(controller) {
        for (const line of lines) {
          controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`))
        }
        controller.close()
      },
    })
    return new Response(body, {
      status,
      headers: { 'Content-Type': 'application/x-ndjson' },
    })
  }

  function fakeFetch(handler) {
    const calls = []
    const original = globalThis.fetch
    globalThis.fetch = async (url, init = {}) => {
      const body = init.body ? JSON.parse(init.body) : null
      const call = { url: String(url), method: init.method, body }
      calls.push(call)
      return handler(call, calls.length)
    }
    return {
      calls,
      restore() {
        globalThis.fetch = original
      },
    }
  }

  await test('resolveInstalledModel falls back from missing default to same family', () => {
    const models = [
      { name: 'qwen3.5:4b', size: 3_000_000_000 },
      { name: 'llama3.1:8b', size: 5_000_000_000 },
    ]
    assert.equal(
      ollama.resolveInstalledModel(models, 'qwen3.5:9b'),
      'qwen3.5:4b',
    )
    assert.equal(
      ollama.resolveInstalledModel(models, 'llama3.1:8b'),
      'llama3.1:8b',
    )
    assert.equal(
      ollama.resolveInstalledModel(models, 'missing:latest'),
      'qwen3.5:4b',
    )
    assert.equal(
      ollama.resolveInstalledModel([], 'qwen3.5:9b'),
      'qwen3.5:9b',
    )
  })

  await test('streamOllamaReflection sends think:false, keep_alive:0, num_ctx and parses stream', async () => {
    const mock = fakeFetch(() =>
      streamResponse([
        { response: '### Mistakes & Avoidance\n', done: false },
        { response: 'You avoided the task.', done: false },
        { response: '', done: true },
      ]),
    )
    try {
      const tokens = []
      const result = await ollama.streamOllamaReflection({
        model: 'qwen3.5:4b',
        system: 'system',
        prompt: 'prompt',
        onToken: (token) => tokens.push(token),
      })
      assert.equal(result, '### Mistakes & Avoidance\nYou avoided the task.')
      assert.deepEqual(tokens, ['### Mistakes & Avoidance\n', 'You avoided the task.'])
      assert.equal(mock.calls.length, 1)
      assert.equal(mock.calls[0].url, 'http://localhost:11434/api/generate')
      assert.equal(mock.calls[0].body.keep_alive, 0)
      assert.equal(mock.calls[0].body.think, false)
      assert.equal(mock.calls[0].body.stream, true)
      assert.equal(mock.calls[0].body.options.num_ctx, ollama.OLLAMA_NUM_CTX)
      assert.ok(mock.calls[0].body.options.num_ctx >= 8192)
    } finally {
      mock.restore()
    }
  })

  await test('streamOllamaChat sends keep_alive:0 and think:false and parses message.content', async () => {
    const mock = fakeFetch(() =>
      streamResponse([
        { message: { role: 'assistant', content: 'Start with ' }, done: false },
        { message: { role: 'assistant', content: 'one task.' }, done: false },
        { message: { role: 'assistant', content: '' }, done: true },
      ]),
    )
    try {
      const tokens = []
      const result = await ollama.streamOllamaChat({
        model: 'qwen3.5:4b',
        messages: [
          { role: 'system', content: 'system' },
          { role: 'user', content: 'Why did I skip the gym?' },
        ],
        onToken: (token) => tokens.push(token),
      })
      assert.equal(result, 'Start with one task.')
      assert.deepEqual(tokens, ['Start with ', 'one task.'])
      assert.equal(mock.calls[0].url, 'http://localhost:11434/api/chat')
      assert.equal(mock.calls[0].body.keep_alive, 0)
      assert.equal(mock.calls[0].body.think, false)
      assert.equal(mock.calls[0].body.stream, true)
      assert.equal(mock.calls[0].body.messages.length, 2)
      assert.equal(mock.calls[0].body.options.num_ctx, ollama.OLLAMA_NUM_CTX)
    } finally {
      mock.restore()
    }
  })

  await test('requests with unsupported think field retry without think but keep keep_alive:0', async () => {
    const mock = fakeFetch((_call, index) => {
      if (index === 1) {
        return new Response(
          JSON.stringify({ error: 'model does not support thinking' }),
          { status: 400 },
        )
      }
      return streamResponse([{ response: 'fallback ok', done: true }])
    })
    try {
      const result = await ollama.streamOllamaReflection({
        model: 'some-model',
        system: 's',
        prompt: 'p',
        onToken: () => {},
      })
      assert.equal(result, 'fallback ok')
      assert.equal(mock.calls.length, 2)
      assert.equal('think' in mock.calls[0].body, true)
      assert.equal('think' in mock.calls[1].body, false)
      assert.equal(mock.calls[1].body.keep_alive, 0)
      assert.equal(mock.calls[1].body.stream, true)
    } finally {
      mock.restore()
    }
  })

  await test('missing model error is classified for settings diagnostics', async () => {
    const mock = fakeFetch(
      () =>
        new Response(
          JSON.stringify({
            error: "model 'qwen3.5:9b' not found, try pulling it first",
          }),
          { status: 404 },
        ),
    )
    try {
      await assert.rejects(
        () =>
          ollama.streamOllamaReflection({
            model: 'qwen3.5:9b',
            system: 's',
            prompt: 'p',
            onToken: () => {},
          }),
        (error) => {
          assert.equal(error.kind, 'model-missing')
          assert.match(error.message, /qwen3\.5:9b/)
          assert.match(error.message, /ollama pull/)
          return true
        },
      )
    } finally {
      mock.restore()
    }
  })

  await test('thinking-only output produces a helpful empty error', async () => {
    const mock = fakeFetch(() =>
      streamResponse([
        { thinking: 'internal reasoning', done: false },
        { response: '', done: true },
      ]),
    )
    try {
      await assert.rejects(
        () =>
          ollama.streamOllamaReflection({
            model: 'qwen3.5:4b',
            system: 's',
            prompt: 'p',
            onToken: () => {},
          }),
        (error) => {
          assert.equal(error.kind, 'empty')
          assert.match(error.message, /hidden reasoning/)
          return true
        },
      )
    } finally {
      mock.restore()
    }
  })

  await test('HTTPS pages get mixed-content diagnostics', () => {
    const originalWindow = globalThis.window
    globalThis.window = {
      location: { origin: 'https://aadecoder.github.io', protocol: 'https:' },
    }
    try {
      assert.equal(ollama.isHttpsPage(), true)
      const help = ollama.ollamaConnectionHelp()
      assert.match(help, /HTTPS/)
      assert.match(help, /mixed content|plain-HTTP/i)
      assert.match(help, /npm run dev/)
      assert.match(help, /localhost:11434/)
    } finally {
      globalThis.window = originalWindow
    }
  })

  await test('daily template renders placeholders and falls back when empty', () => {
    const defs = [
      { id: 'exercise', name: 'Exercise', color: 'blue' },
      { id: 'reading', name: 'Reading', color: 'red' },
    ]
    const template = `---\ndate: {{date}}\nweekday: {{date:EEEE}}\n---\n\n# {{heading}}\n\nAlias {{title}}\n\n{{streaks}}\n`
    const rendered = daily.renderDailyTemplate(
      template,
      '2026-12-22',
      defs,
    )
    assert.match(rendered, /date: 2026-12-22/)
    assert.match(rendered, /weekday: Tuesday/)
    assert.match(rendered, /# Tuesday, 22 December 2026/)
    assert.match(rendered, /Alias Tuesday, 22 December 2026/)
    assert.match(rendered, /- \[ \] Exercise/)
    assert.match(rendered, /- \[ \] Reading/)
    assert.equal(rendered.endsWith('\n'), true)

    const emptyFallback = daily.renderDailyTemplate('', '2026-12-22', defs)
    assert.match(emptyFallback, /# Tuesday, 22 December 2026/)
    assert.equal(
      daily.createDailyNote('2026-12-22', defs, template),
      rendered,
    )
  })

  await test('filesystem entry naming sanitizes file and folder names', () => {
    assert.equal(
      filesystem.normalizeEntryName('My / Note', 'file'),
      'My - Note.md',
    )
    assert.equal(
      filesystem.normalizeEntryName('already.md', 'file'),
      'already.md',
    )
    assert.equal(
      filesystem.normalizeEntryName('Projects.md', 'folder'),
      'Projects',
    )
    assert.throws(() => filesystem.normalizeEntryName('   ', 'file'))
    assert.throws(() => filesystem.normalizeEntryName('   ', 'folder'))
    assert.equal(filesystem.parentPath('a/b/c.md'), 'a/b')
    assert.equal(filesystem.baseName('a/b/c.md'), 'c.md')
    assert.equal(filesystem.joinPath('a', 'b'), 'a/b')
  })

  const streakDefs = [
    { id: 'exercise', name: 'Exercise', color: 'blue' },
    { id: 'reading', name: 'Reading', color: 'red' },
  ]
  const makeNote = (date, extra = '') => `---
date: ${date}
type: daily
---

# ${date}

## Tasks

- [x] Done thing
- [ ] Avoided thing

## Journal

Journal prose for ${date}. ${extra}

## Streaks

- [x] Exercise
- [ ] Reading
`

  await test('reflection context includes history, strips stale AI reflections, and respects budget', () => {
    const today = {
      date: '2026-12-22',
      path: 'daily/2026-12-22.md',
      content:
        makeNote('2026-12-22') +
        '\n## AI Reflection\n\n### Mistakes & Avoidance\n\nOLD AI OUTPUT SHOULD VANISH\n',
    }
    const previous = []
    for (let day = 1; day <= 14; day += 1) {
      const date = `2026-12-${String(day).padStart(2, '0')}`
      previous.push({
        date,
        path: `daily/${date}.md`,
        content:
          makeNote(date, 'x'.repeat(3000)) +
          `\n## AI Reflection\n\nSTALE_${day}\n`,
      })
    }
    const context = reflection.buildReflectionContext({
      today,
      previous,
      streaks: streakDefs,
    })
    assert.match(context, /## Previous days/)
    assert.match(context, /The 14 most recent existing entries/)
    assert.match(context, /### 2026-12-01/)
    assert.match(context, /### 2026-12-14/)
    assert.doesNotMatch(context, /OLD AI OUTPUT SHOULD VANISH/)
    assert.doesNotMatch(context, /STALE_/)
    assert.match(context, /Unfinished tasks: "Avoided thing"/)
    // 14 notes * 2000 char max body budget + metadata/day headers.
    assert.ok(context.length < 40000, `context too large: ${context.length}`)
  })

  await test('reflection normalization and upsert preserve prose, tasks and streaks', () => {
    const original = makeNote('2026-12-22')
    const raw = `# AI Reflection\n\n## Mistakes & Avoidance\n\nYou avoided the hardest task.\n\n### Thinking & Habit Blindspots\n\nLikely fatigue narrative.\n\n## Actionable Adjustments\n\n- Do the hard thing first.\n\n#### Follow-up Questions\n\n- What blocked you?\n`
    const normalized = reflection.normalizeAiReflection(raw)
    assert.doesNotMatch(normalized, /# AI Reflection/)
    assert.match(normalized, /### Mistakes & Avoidance/)
    assert.match(normalized, /### Actionable Adjustments/)
    assert.match(normalized, /### Follow-up Questions/)
    const withReflection = reflection.upsertAiReflection(original, raw)
    assert.match(withReflection, /- \[ \] Avoided thing/)
    assert.match(withReflection, /Journal prose for 2026-12-22/)
    assert.match(withReflection, /## AI Reflection/)
    assert.match(withReflection, /### Follow-up Questions/)
    assert.equal(
      reflection.stripAiReflection(withReflection).trim(),
      original.trim(),
    )

    const replaced = reflection.upsertAiReflection(
      withReflection,
      '### Mistakes & Avoidance\n\nNEW REFLECTION\n\n### Follow-up Questions\n\n- New question?',
    )
    assert.match(replaced, /NEW REFLECTION/)
    assert.doesNotMatch(replaced, /You avoided the hardest task/)
    assert.match(replaced, /- \[x\] Done thing/)
    assert.equal((replaced.match(/## AI Reflection/g) ?? []).length, 1)
  })

  await test('prompts require follow-up questions and history wording reflects count', () => {
    assert.match(prompt.REFLECTION_SYSTEM_PROMPT, /### Follow-up Questions/)
    assert.match(prompt.REFLECTION_SYSTEM_PROMPT, /four level-three headings/)
    const withHistory = prompt.buildReflectionPrompt('ctx', 'Tuesday', 14)
    assert.match(withHistory, /14 previous journal entries/)
    assert.match(withHistory, /Follow-up Questions/)
    const withoutHistory = prompt.buildReflectionPrompt('ctx', 'Tuesday', 0)
    assert.match(withoutHistory, /Only today has been supplied/)
    const followUp = prompt.buildFollowUpSystemPrompt({
      dateLabel: 'Tuesday',
      noteBody: 'note',
      reflection: 'reflection',
      historyBrief: '- 2026-12-21: 10 words',
    })
    assert.match(followUp, /Today's note/)
    assert.match(followUp, /Current AI reflection/)
    assert.match(followUp, /Recent daily summary/)
    const revision = prompt.buildRevisionPrompt({
      dateLabel: 'Tuesday',
      noteBody: 'note',
      reflection: 'reflection',
      transcript: 'User: answer\n\nCoach: reply',
      historyBrief: '',
    })
    assert.match(revision, /Follow-up conversation/)
    assert.match(revision, /User: answer/)
    assert.match(revision, /Rewrite the complete reflection/)
  })

  await test('follow-up evidence strips AI reflection and transcript keeps roles', () => {
    const note =
      makeNote('2026-12-22') +
      '\n## AI Reflection\n\n### Mistakes & Avoidance\n\nHIDDEN_FROM_CHAT\n'
    const evidence = reflection.buildFollowUpNoteEvidence(note)
    assert.doesNotMatch(evidence, /HIDDEN_FROM_CHAT/)
    assert.match(evidence, /Journal prose for 2026-12-22/)
    const transcript = reflection.formatFollowUpTranscript([
      { role: 'user', content: 'I was sick.' },
      { role: 'assistant', content: '  ' },
      { role: 'assistant', content: 'Then recovery matters.' },
    ])
    assert.equal(
      transcript,
      'User: I was sick.\n\nCoach: Then recovery matters.',
    )
    const brief = reflection.buildDailyHistoryBrief(
      {
        '2026-12-21': {
          date: '2026-12-21',
          path: 'daily/2026-12-21.md',
          words: 120,
          tasksDone: 1,
          tasksTotal: 2,
          completedStreaks: ['exercise'],
        },
        '2026-12-22': {
          date: '2026-12-22',
          path: 'daily/2026-12-22.md',
          words: 50,
          tasksDone: 0,
          tasksTotal: 1,
          completedStreaks: [],
        },
      },
      '2026-12-22',
      14,
    )
    assert.match(brief, /2026-12-21: 120 words, tasks 1\/2/)
    assert.doesNotMatch(brief, /2026-12-22/)
  })
} finally {
  await server.close()
}

const failed = results.filter((item) => !item.ok)
console.log(`\n${results.length - failed.length}/${results.length} tests passed`)
if (failed.length > 0) process.exit(1)
