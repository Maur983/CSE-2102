import { BrowserRouter, Routes, Route } from 'react-router'
import 'bootstrap/dist/css/bootstrap.min.css';
import { Button } from 'react-bootstrap';
//import { useState } from "react"
import ListPage from './components/ListPage';
import Fact from './components/Fact'
import Bored from './components/Bored'
import ListCard from './components/ListCard';
import Welcome from './components/Welcome'
import Counter from './components/Counter'
import HomePage from './components/pages/HomePage'
import AboutPage from './components/pages/AboutPage'
import Nav from "./components/Nav"
import './App.css'

function App() {
  const myitems = [
    {"name": "Samson Johnson", "position": "Center", "description": "N/A"},
    {"name": "Alex Karaban", "position": "Forward", "description": "N/A"},
    {"name": "Liam McNeeley", "position": "Forward", "description": "N/A"},
    {"name": "Solo Ball", "position": "Shooting Guard", "description": "N/A"},
    {"name": "Hassan Diarra", "position": "Point Guard", "description": "N/A"}];

  return (
      <section id="center">
        <div className="hero">
          <Welcome name="Mauricio" />
        </div>
        <div>
          <p>
            Edit <code>src/App.tsx</code> and save to test <code>HMR</code>
          </p>
        </div>
        <Button variant="success">
          Test
        </Button>
        <Button>
          Test
        </Button>
        <div className="container">
          <ListPage length={6}/>
        </div>
        <ListCard items={myitems} />
        <Fact/>
        <Bored/>
        <Counter/>
        <BrowserRouter>
        <div>
          <Nav />
          <Routes>
            <Route path="/" element={<HomePage />} />
          </Routes>
          <Routes>
            <Route path="/about" element={<AboutPage />} />
          </Routes>
        </div>
        </BrowserRouter>
  </section>
  )
}

export default App