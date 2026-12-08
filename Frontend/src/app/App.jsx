import "./App.css"
import { Editor } from "@monaco-editor/react"
import { MonacoBinding } from "y-monaco"
import { useMemo, useState, useEffect, useSyncExternalStore } from "react"
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"

const LANGUAGE_OPTIONS = [
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "python", label: "Python" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
]

function getUserColor(clientId) {
  const hue = Math.round((clientId * 137.508) % 360)
  return `hsl(${hue} 78% 58%)`
}

function App() {

  const [ editor, setEditor ] = useState(null)
  const [ awareness, setAwareness ] = useState(null)
  const ydoc = useMemo(() => {
    const doc = new Y.Doc()
    doc.getMap("files").set("untitled.js", new Y.Text())
    return doc
  }, [])
  const yFiles = useMemo(() => ydoc.getMap("files"), [ ydoc ])
  const ySettings = useMemo(() => ydoc.getMap("settings"), [ ydoc ])
  const fileListStore = useMemo(() => {
    let snapshot = Array.from(yFiles.keys())

    return {
      getSnapshot: () => snapshot,
      subscribe: (callback) => {
        const updateFiles = () => {
          snapshot = Array.from(yFiles.keys())
          callback()
        }

        yFiles.observe(updateFiles)
        return () => yFiles.unobserve(updateFiles)
      },
    }
  }, [ yFiles ])
  const languageStore = useMemo(() => {
    let snapshot = ySettings.get("language") || "javascript"

    return {
      getSnapshot: () => snapshot,
      subscribe: (callback) => {
        const updateLanguage = () => {
          const nextLanguage = ySettings.get("language")
          snapshot = LANGUAGE_OPTIONS.some(option => option.value === nextLanguage)
            ? nextLanguage
            : "javascript"
          callback()
        }

        ySettings.observe(updateLanguage)
        return () => ySettings.unobserve(updateLanguage)
      },
    }
  }, [ ySettings ])
  const fileNames = useSyncExternalStore(
    fileListStore.subscribe,
    fileListStore.getSnapshot,
    fileListStore.getSnapshot,
  )
  const language = useSyncExternalStore(
    languageStore.subscribe,
    languageStore.getSnapshot,
    languageStore.getSnapshot,
  )
  const [ username, setUsername ] = useState(() => {
    return (new URLSearchParams(window.location.search).get("username") || "").trim()
  })
  const [ usernameInput, setUsernameInput ] = useState(() => {
    return (new URLSearchParams(window.location.search).get("username") || "").trim()
  })
  const [ joinError, setJoinError ] = useState("")
  const [ users, setUsers ] = useState([])
  const [ textRevision, setTextRevision ] = useState(0)
  const [ selectedFileName, setSelectedFileName ] = useState(fileNames[0] ?? null)
  const [ newFileName, setNewFileName ] = useState("")
  const activeFileName = fileNames.includes(selectedFileName)
    ? selectedFileName
    : fileNames[0] ?? null
  const activeFileText = activeFileName ? yFiles.get(activeFileName) : null

  useEffect(() => {
    const handleTextChange = () => setTextRevision(revision => revision + 1)
    yFiles.observeDeep(handleTextChange)
    return () => yFiles.unobserveDeep(handleTextChange)
  }, [ yFiles ])

  const handleMount = (editor) => {
    setEditor(editor)
  }

  useEffect(() => {
    if (!editor) {
      return
    }

    const model = editor.getModel()
    if (!model) {
      return
    }

    if (!activeFileName) {
      model.setValue("")
      return
    }

    if (!(activeFileText instanceof Y.Text)) {
      return
    }

    model.setValue(activeFileText.toString())
    const binding = new MonacoBinding(activeFileText, model, new Set([ editor ]))

    return () => binding.destroy()
  }, [ activeFileName, activeFileText, editor ])

  const handleCreateFile = (e) => {
    e.preventDefault()
    const requestedName = newFileName.trim()
    if (!requestedName) {
      return
    }

    const extensionIndex = requestedName.lastIndexOf(".")
    const baseName = extensionIndex > 0
      ? requestedName.slice(0, extensionIndex)
      : requestedName
    const extension = extensionIndex > 0 ? requestedName.slice(extensionIndex) : ""
    let fileName = requestedName
    let suffix = 2

    while (yFiles.has(fileName)) {
      fileName = `${baseName}-${suffix}${extension}`
      suffix += 1
    }

    yFiles.set(fileName, new Y.Text())
    setSelectedFileName(fileName)
    setNewFileName("")
  }

  const handleDeleteFile = (fileName) => {
    yFiles.delete(fileName)
  }

  const getCursorStatus = (user) => {
    const selection = user.selection
    const fileText = selection && yFiles.get(selection.fileName)
    if (!(fileText instanceof Y.Text) || !selection.head) {
      return "No cursor"
    }

    const head = Y.createAbsolutePositionFromRelativePosition(selection.head, ydoc)
    if (!head || head.type !== fileText) {
      return `${selection.fileName} · cursor`
    }

    const line = fileText.toString().slice(0, head.index).split("\n").length
    return `${selection.fileName}:${line}`
  }

  const handleJoin = (e) => {
    e.preventDefault()
    const normalizedUsername = usernameInput.trim()
    if (!normalizedUsername) {
      setJoinError("Enter a username.")
      return
    }

    const url = new URL(window.location.href)
    url.searchParams.set("username", normalizedUsername)
    window.history.pushState({}, "", `${url.pathname}${url.search}${url.hash}`)
    setUsername(normalizedUsername)
    setUsernameInput(normalizedUsername)
    setJoinError("")
  }

  useEffect(() => {
    if (!username) {
      return
    }

    const provider = new SocketIOProvider("/", "monaco", ydoc, {
      autoConnect: true,
    })
    const providerAwareness = provider.awareness
    providerAwareness.setLocalStateField("user", {
      username,
      color: getUserColor(ydoc.clientID),
    })
    setAwareness(providerAwareness)

    const updateUsers = () => {
      const connectedUsers = Array.from(providerAwareness.getStates().entries())
        .map(([ clientId, state ]) => {
          if (!state.user || !state.user.username) {
            return null
          }

          const color = typeof state.user.color === "string" &&
            /^hsl\(\d{1,3} 78% 58%\)$/.test(state.user.color)
            ? state.user.color
            : getUserColor(clientId)

          return {
            clientId,
            username: state.user.username,
            color,
            selection: state.selection,
          }
        })
        .filter(Boolean)

      setUsers(connectedUsers)
    }
    providerAwareness.on("change", updateUsers)
    updateUsers()

    function handleBeforeUnload() {
      providerAwareness.setLocalStateField("selection", null)
      providerAwareness.setLocalStateField("user", null)
    }

    window.addEventListener("beforeunload", handleBeforeUnload)

    return () => {
      providerAwareness.off("change", updateUsers)
      provider.disconnect()
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [ username, ydoc ])

  useEffect(() => {
    if (!editor || !awareness) {
      return
    }

    const model = editor.getModel()
    const updateLocalSelection = () => {
      if (!model || !activeFileName || !(activeFileText instanceof Y.Text)) {
        awareness.setLocalStateField("selection", null)
        return
      }

      const selection = editor.getSelection()
      if (!selection) {
        return
      }

      const startOffset = model.getOffsetAt(selection.getStartPosition())
      const endOffset = model.getOffsetAt(selection.getEndPosition())
      const cursorPosition = editor.getPosition()
      if (!cursorPosition) {
        return
      }

      const head = model.getOffsetAt(cursorPosition)
      const anchor = head === startOffset ? endOffset : startOffset
      awareness.setLocalStateField("selection", {
        fileName: activeFileName,
        anchor: Y.createRelativePositionFromTypeIndex(activeFileText, anchor),
        head: Y.createRelativePositionFromTypeIndex(activeFileText, head),
      })
    }

    updateLocalSelection()
    if (!model) {
      return
    }

    const selectionListener = editor.onDidChangeCursorSelection(updateLocalSelection)
    return () => selectionListener.dispose()
  }, [ activeFileName, activeFileText, awareness, editor ])

  useEffect(() => {
    if (
      !editor ||
      !activeFileName ||
      !(activeFileText instanceof Y.Text)
    ) {
      return
    }

    const model = editor.getModel()
    if (!model) {
      return
    }

    const decorations = []
    users.forEach(user => {
      const selection = user.selection
      if (
        user.clientId === ydoc.clientID ||
        !selection ||
        selection.fileName !== activeFileName ||
        !selection.anchor ||
        !selection.head
      ) {
        return
      }

      const anchor = Y.createAbsolutePositionFromRelativePosition(selection.anchor, ydoc)
      const head = Y.createAbsolutePositionFromRelativePosition(selection.head, ydoc)
      if (
        !anchor ||
        !head ||
        anchor.type !== activeFileText ||
        head.type !== activeFileText
      ) {
        return
      }

      const start = model.getPositionAt(Math.min(anchor.index, head.index))
      const end = model.getPositionAt(Math.max(anchor.index, head.index))
      const headIsAfterAnchor = head.index >= anchor.index
      const cursorClass = `yRemoteSelectionHead yRemoteSelectionHead-${user.clientId}`

      decorations.push({
        range: {
          startLineNumber: start.lineNumber,
          startColumn: start.column,
          endLineNumber: end.lineNumber,
          endColumn: end.column,
        },
        options: {
          className: `yRemoteSelection yRemoteSelection-${user.clientId}`,
          afterContentClassName: headIsAfterAnchor ? cursorClass : undefined,
          beforeContentClassName: headIsAfterAnchor ? undefined : cursorClass,
        },
      })
    })

    const decorationIds = editor.deltaDecorations([], decorations)
    return () => editor.deltaDecorations(decorationIds, [])
  }, [ activeFileName, activeFileText, editor, textRevision, users, ydoc ])

  if (!username) {
    return (
      <main className="h-screen w-full bg-gray-950 flex gap-4 p-4 items-center justify-center" >
        <form
          onSubmit={handleJoin}
          className="flex flex-col gap-4">
          <input
            type="text"
            placeholder="Enter your username"
            className="p-2 rounded-lg bg-gray-800 text-white"
            name="username"
            value={usernameInput}
            onChange={e => {
              setUsernameInput(e.target.value)
              setJoinError("")
            }}
            aria-invalid={Boolean(joinError)}
            aria-describedby={joinError ? "join-error" : undefined}
          />
          {joinError && <p id="join-error" role="alert" className="text-red-400">{joinError}</p>}
          <button
            type="submit"
            className="p-2 rounded-lg bg-amber-50 text-gray-950 font-bold"
          >
            Join
          </button>
        </form>
      </main>
    )
  }

  return (
    <main
      className="h-screen w-full bg-gray-950 flex gap-4 p-4"
    >
      <aside
        className="h-full w-1/4 bg-amber-50 rounded-lg "
      >
        <h2 className="text-2xl font-bold p-4 border-b border-gray-300">Files</h2>
        <form onSubmit={handleCreateFile} className="flex gap-2 p-4">
          <input
            type="text"
            value={newFileName}
            onChange={e => setNewFileName(e.target.value)}
            placeholder="File name"
            aria-label="New file name"
            required
            className="min-w-0 flex-1 p-2 rounded bg-white"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded bg-gray-800 text-white"
          >
            Add
          </button>
        </form>
        <ul className="px-4 pb-4">
          {fileNames.map(fileName => (
            <li key={fileName} className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={() => setSelectedFileName(fileName)}
                aria-current={activeFileName === fileName ? "page" : undefined}
                className={`min-w-0 flex-1 truncate p-2 text-left rounded ${
                  activeFileName === fileName
                    ? "bg-amber-200 text-gray-950"
                    : "bg-gray-200 text-gray-950"
                }`}
              >
                {fileName}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteFile(fileName)}
                aria-label={`Delete ${fileName}`}
                className="px-3 rounded bg-red-700 text-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <h2 className="text-2xl font-bold p-4 border-b border-gray-300">Users</h2>
        <ul className="p-4">
          {users.map(user => (
            <li key={user.clientId} className="flex items-center gap-2 p-2 bg-gray-800 text-white rounded mb-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: user.color }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate">{user.username}</span>
              <span className="shrink-0 text-xs text-gray-300">{getCursorStatus(user)}</span>
            </li>
          ))}
        </ul>

      </aside>
      <section
        className="h-full w-3/4 bg-neutral-800 rounded-lg overflow-hidden flex flex-col">
        <header className="flex items-center justify-between gap-4 p-3 border-b border-gray-700">
          <h2 className="font-semibold text-white">Editor</h2>
          <label className="flex items-center gap-2 text-sm text-white">
            Language
            <select
              value={language}
              onChange={e => ySettings.set("language", e.target.value)}
              className="rounded bg-gray-700 px-3 py-2 text-white"
            >
              {LANGUAGE_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
        </header>
        <div className="min-h-0 flex-1">
          <Editor
            height="100%"
            language={language}
            defaultValue=""
            theme="vs-dark"
            onMount={handleMount}
          />
        </div>
        <style>{users.map(user => {
          const translucentColor = user.color.replace(")", " / 0.28)")
          return `
            .yRemoteSelection-${user.clientId} {
              background-color: ${translucentColor};
            }
            .yRemoteSelectionHead-${user.clientId} {
              color: ${user.color};
            }
          `
        }).join("\n")}</style>
      </section>

    </main>
  )
}

export default App
