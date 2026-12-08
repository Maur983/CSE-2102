Commands to build the dockerfiles:
ubuntu: docker build -f hw02/ubuntu/Dockerfile -t hw02-ubuntu ./hw02
alpine: docker build -f hw02/alpine/Dockerfile -t hw02-alpine ./hw02
python: docker build -f hw02/python/Dockerfile -t hw02-python ./hw02
Commands to run the three dockerfiles
ubuntu: docker run -d -p 5001:5000 hw02-ubuntu 
alpine: docker run -d -p 5002:5000 hw02-alpine
python: docker run -d -p 5003:5000 hw02-python
