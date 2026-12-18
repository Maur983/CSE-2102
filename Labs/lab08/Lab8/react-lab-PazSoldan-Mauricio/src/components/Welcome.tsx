function Welcome(props: { name: string }){
    return <div>
        <h1>Welcome to my first react app</h1>
        <h2>How are you {props.name}</h2>
    </div>
}

export default Welcome