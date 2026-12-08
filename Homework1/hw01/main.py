"""This our calculator we will ask for the numbers first and then operation."""

def calculator(n1, n2, op):
    """
    This is the calculator function which takes two numbers and symbol of the operation.
    Returns:
        _type_: result of the operation or error.
    """
    if op == "+":
        result = n1+n2
        return result

    if op == "-":
        result = n1-n2
        return result

    if op == "*":
        result = n1*n2
        return result

    if op == "/":
        if n2 == 0:
            return "division by zero error"
        result = n1/n2
        return result

    return "This not possible to calculate"


if __name__ == "__main__":
    NUM1 = float(input(""))
    NUM2 = float(input(""))
    OPERATION = str(input(""))
    print(calculator(NUM1, NUM2 , OPERATION))
