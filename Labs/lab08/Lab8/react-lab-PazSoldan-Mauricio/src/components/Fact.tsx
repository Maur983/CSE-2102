import { useEffect, useState } from 'react';


function Fact() {
    const [data, setData] = useState<{ fact: string }  | null>(null);
    useEffect(() => {
        async function getFact() {
            const response = await fetch('https://catfact.ninja/fact')
            const mydata = await response.json()
            setData(mydata)
    }
    getFact()
}, []) //The [] causes this to run only once
return data ? <p>{data.fact}</p> : null
}
export default Fact;
