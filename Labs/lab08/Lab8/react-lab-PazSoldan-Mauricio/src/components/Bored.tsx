import { useEffect, useState } from 'react';

interface IDataModel {
  activity: string,
  type: string,
  participants: number,
  price: number,
  link: string,
  key: string,
  accessibility: number
}


function Bored() {
    const [data, setData] = useState<IDataModel | null>(null);
    useEffect(() => {
        async function getdata() {
            const response = await fetch('https://www.boredapi.com/api/activity')
            const mydata = await response.json()
            setData(mydata)
    }
    getdata()
}, []) //The [] causes this to run only once
return data ? <p>{data.type}, {data.activity}, {data.accessibility}</p> : null
}
export default Bored;