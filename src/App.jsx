   import './App.css'
   import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
   import Login from './pages/Login/Login';
   import Dashboard from './pages/Dashboard/Dashboard';
   import Editor from './pages/Editor/Editor';
   import FileDemo from './pages/Editor/FileDemo';

   function App() {
     return (
       <BrowserRouter>
         <Routes>
           <Route path="/" element={<Navigate to="/login" />} />
           <Route path="/login" element={<Login />} />
           <Route path="/dashboard" element={<Dashboard />} />
           <Route path="/editor/:id" element={<Editor />} />
          <Route path="/file-demo" element={<FileDemo />} />
         </Routes>
       </BrowserRouter>
     );
   }

   export default App;