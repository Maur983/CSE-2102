import sqlite3

conn = sqlite3.connect("Course.db")
cur = conn.cursor()
#cur.execute("create table student (s_id integer primary key, name text)")
#cur.execute("insert into student(s_id, name) values (?, ?)", (1, "Bill"))
#name = input("Please enter your name ")
#cur.execute("insert into student(s_id, name) values (?, ?)", (2, name))

#cur.execute("select * from student")
#print(cur.fetchall())

conn.commit()
conn.close()