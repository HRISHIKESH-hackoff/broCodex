import "./App.css"
import { Editor } from "@monaco-editor/react"
import { MonacoBinding } from "y-monaco"
import { useMemo, useState, useEffect, useSyncExternalStore } from "react"
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"

function App() {

  const [ editor, setEditor ] = useState(null)
  const ydoc = useMemo(() => {
    const doc = new Y.Doc()
    doc.getMap("files").set("untitled.js", new Y.Text())
    return doc
  }, [])
  const yFiles = useMemo(() => ydoc.getMap("files"), [ ydoc ])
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
  const fileNames = useSyncExternalStore(
    fileListStore.subscribe,
    fileListStore.getSnapshot,
    fileListStore.getSnapshot,
  )
  const [ username, setUsername ] = useState(() => {
    return new URLSearchParams(window.location.search).get("username") || ""
  })
  const [ users, setUsers ] = useState([])
  const [ selectedFileName, setSelectedFileName ] = useState(fileNames[0] ?? null)
  const [ newFileName, setNewFileName ] = useState("")
  const activeFileName = fileNames.includes(selectedFileName)
    ? selectedFileName
    : fileNames[0] ?? null
  const activeFileText = activeFileName ? yFiles.get(activeFileName) : null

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

  const handleJoin = (e) => {
    e.preventDefault()
    setUsername(e.target.username.value)
    window.history.pushState({}, "", "?username=" + e.target.username.value)



  }

  useEffect(() => {

    console.log(username)

    if (username) {

      const provider = new SocketIOProvider("/", "monaco", ydoc, {
        autoConnect: true,
      })

      provider.awareness.setLocalStateField("user", { username })


      const states = Array.from(provider.awareness.getStates().values())

      console.log(states)

      setUsers(states.filter(state => state.user && state.user.username).map(state => state.user))

      provider.awareness.on("change", () => {
        const states = Array.from(provider.awareness.getStates().values())
        setUsers(states.filter(state => state.user && state.user.username).map(state => state.user))
      })

      function handleBeforeUnload() {
        provider.awareness.setLocalStateField("user", null)
      }

      window.addEventListener("beforeunload", handleBeforeUnload)


      return () => {
        provider.disconnect()
        window.removeEventListener("beforeunload", handleBeforeUnload)
      }
    }
  }, [
    username,
    ydoc,
  ])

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
          />
          <button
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
          {users.map((user, index) => (
            <li key={index} className="p-2 bg-gray-800 text-white rounded mb-2">
              {user.username}
            </li>
          ))}
        </ul>

      </aside>
      <section
        className="w-3/4 bg-neutral-800 rounded-lg overflow-hidden">
        <Editor
          height="100%"
          defaultLanguage="javascript"
          defaultValue=""
          theme="vs-dark"
          onMount={handleMount}
        />
      </section>

    </main>
  )
}

export default App
