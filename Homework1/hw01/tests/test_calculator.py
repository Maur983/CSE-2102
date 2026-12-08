"""This the testing file for the main.py"""
import os
import sys

current_dir = os.path.dirname(os.path.abspath(__file__))

hw01_dir = os.path.dirname(current_dir)

sys.path.append(hw01_dir)

calculator = __import__("main").calculator


def test_addition():
    """
    This is to test addition and negative number cases
    """
    assert calculator(1,2,"+") == 3.0
    assert calculator(1,-2,"+") == -1.0
    assert calculator(1.2,2,"+") == 3.2

def test_subtraction():
    """
    This is to test subtraction and negative number cases
    """
    assert calculator(5,2,"-") == 3.0
    assert calculator(3,-2,"-") == 5.0
    assert calculator(3.5,.5,"-") == 3.0

def test_multiplication():
    """
    This is to test multiplication and negative number cases
    """
    assert calculator(2,5,"*") == 10.0
    assert calculator(2,0,"*") == 0
    assert calculator(-1,5,"*") == -5.0
    assert calculator(-3,-2,"*") == 6.0
    assert calculator(2,0.5,"*") == 1.0

def test_division():
    """
    This is to test division and division by zero error
    """
    assert calculator(0,0,"/") == "division by zero error"
    assert calculator(15,3,"/") == 5.0
    assert calculator(0.5,0.5,"/") == 1.0
    assert calculator(-8,2,"/") == -4.0
    assert calculator(-9,-3,"/") == 3.0

def test_invalid():
    """
    To test error messages from invalid inputs
    """
    assert calculator ("Hi","hello","%") == "This not possible to calculate"
