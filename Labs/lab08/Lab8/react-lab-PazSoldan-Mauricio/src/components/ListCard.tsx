import Card from 'react-bootstrap/Card';

export interface Props{
    items: Array<{
    name: string; 
    position: string;
    description : string;
    }>;
}
function ListCard( { items }: Props ) {
    return items.map(item => (
    <Card style={{ width: '18rem' }}>
        <Card.Body>
            <Card.Title>{item.name} {item.position}</Card.Title>
            <Card.Text>
                {item.description}
            </Card.Text>
        </Card.Body>
    </Card>
    ));
}

export default ListCard;