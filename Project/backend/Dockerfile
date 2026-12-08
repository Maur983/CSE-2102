FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --default-timeout=120 --retries 10 -r requirements.txt
COPY . .

EXPOSE 5001

CMD ["sh", "-c", "python init_db.py && flask --app main:app run --host=0.0.0.0 --port=5001"]
